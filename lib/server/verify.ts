import "server-only";
import { CATEGORIES } from "../categories";
import type { Category, ReportStatus, Severity } from "../types";

export interface VerifyInput {
  category: Category;
  locationName: string;
  description: string;
  lat: number;
  lng: number;
  sha256?: string | null;
  hasPhoto?: boolean;
  gpsAccuracy?: number | null;
  severity?: Severity;
}

export interface VerifyResult {
  trustScore: number;
  summary: string;
  source: string | null;
  engine: "firecrawl" | "heuristic";
  status: ReportStatus;
  matches: { title: string; url: string; official: boolean }[];
}

const FIRECRAWL_URL = "https://api.firecrawl.dev/v1/search";
const FIRECRAWL_TIMEOUT_MS = 6_000;

const KEYWORDS: Record<Category, string[]> = {
  fire: ["incendio", "fuego", "humo", "llamas", "foco", "calor", "quema", "brasa", "queimada", "incêndio"],
  frost: ["helada", "escarcha", "frío", "frio", "nieve", "granizo", "congel", "bajo cero", "geada"],
  drought: ["sequía", "sequia", "seco", "humedal", "laguna", "caudal", "estiaje", "agua", "seca"],
  flood: ["inundación", "inundacion", "crecida", "alud", "barro", "desborde", "lluvia", "tormenta", "aluvión", "enchente"],
};

const SEARCH_TERMS: Record<Category, string> = {
  fire: "alerta incendio forestal",
  frost: "alerta helada temperaturas extremas",
  drought: "alerta sequía humedal",
  flood: "alerta inundación crecida alud",
};

const OFFICIAL_DOMAINS = [
  "smn.gob.ar", "argentina.gob.ar", "inta.gob.ar", "ina.gob.ar", "jujuy.gob.ar", "salta.gob.ar",
  "senamhi.gob.pe", "senamhi.gob.bo", "inpe.br", "cemaden.gov.br", "gov.br", "meteochile.gob.cl", "onemi.gov.cl",
  "firms.modaps.eosdis.nasa.gov", "nasa.gov", "reliefweb.int", "copernicus.eu", "gdacs.org",
];

const isOfficial = (url: string) => {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return OFFICIAL_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`)) || /\.gob\.|\.gov\./.test(host);
  } catch {
    return false;
  }
};

const SOCIAL = /(^|\.)(facebook|instagram|x|twitter|tiktok|youtube|threads)\.com$/;
const isSocial = (url: string) => {
  try {
    return SOCIAL.test(new URL(url).hostname.replace(/^www\./, ""));
  } catch {
    return true;
  }
};

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const statusFor = (score: number): ReportStatus => (score >= 70 ? "verified" : "pending");

/** Local checks: geography, evidence integrity (SHA-256), GPS precision and description coherence. */
function heuristic(i: VerifyInput) {
  const notes: string[] = [];
  let score = 35;

  const inLatAm = i.lat >= -56 && i.lat <= 33 && i.lng >= -118 && i.lng <= -34;
  if (inLatAm) {
    score += 10;
    notes.push("ubicación dentro de la red LatAm");
  } else {
    score -= 10;
    notes.push("ubicación fuera de la cobertura LatAm");
  }

  if (i.sha256 && /^[a-f0-9]{64}$/i.test(i.sha256)) {
    score += 10;
    notes.push("hash SHA-256 íntegro");
  }
  if (i.hasPhoto) score += 10;
  if (i.gpsAccuracy != null) score += i.gpsAccuracy <= 25 ? 12 : i.gpsAccuracy <= 100 ? 8 : 3;

  const text = i.description.toLowerCase();
  const kw = KEYWORDS[i.category].filter((k) => text.includes(k));
  if (kw.length) {
    score += Math.min(kw.length, 2) * 5;
    notes.push(`descripción coherente con ${CATEGORIES[i.category].short.toLowerCase()}`);
  } else if (text.length < 12) {
    score -= 5;
  }
  if (i.severity === "critical") score -= 4;

  return { score: clamp(score), notes };
}

const OFFICIAL_SITES = "(site:gob.ar OR site:gov.ar OR site:gob.bo OR site:gob.pe OR site:gob.cl OR site:gov.br OR site:reliefweb.int)";
const NO_SOCIAL = "-site:facebook.com -site:instagram.com -site:tiktok.com -site:x.com -site:youtube.com";

type SearchHit = { url?: string; title?: string; description?: string };

async function firecrawlQuery(query: string, apiKey: string, signal: AbortSignal): Promise<SearchHit[]> {
  const res = await fetch(FIRECRAWL_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, limit: 5, lang: "es", tbs: "qdr:m" }),
    signal,
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Firecrawl HTTP ${res.status}`);
  const json = (await res.json()) as { success?: boolean; data?: SearchHit[] };
  if (json.success === false) throw new Error("Firecrawl success=false");
  return json.data ?? [];
}

const hostOf = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

const fold = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Runs an official-sites query and a no-social news query in parallel; keeps on-topic hits, official first. */
async function firecrawlSearch(i: VerifyInput, apiKey: string) {
  const zone = i.locationName && !/^-?\d/.test(i.locationName) ? i.locationName.replace(/\(.*?\)/g, "").trim() : "Argentina";
  const places = zone.split(/[,·/]/).map((t) => fold(t.trim())).filter((t) => t.length > 2);
  const signal = AbortSignal.timeout(FIRECRAWL_TIMEOUT_MS);
  const base = `${SEARCH_TERMS[i.category]} ${zone}`;
  const settled = await Promise.allSettled([
    firecrawlQuery(`${base} ${OFFICIAL_SITES}`, apiKey, signal),
    firecrawlQuery(`${base} ${NO_SOCIAL}`, apiKey, signal),
  ]);
  if (settled.every((r) => r.status === "rejected")) throw (settled[0] as PromiseRejectedResult).reason;

  const words = KEYWORDS[i.category].map(fold);
  const seen = new Set<string>();
  const hits = settled
    .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .filter((d): d is SearchHit & { url: string } => typeof d.url === "string" && !seen.has(d.url) && !!seen.add(d.url))
    .filter((d) => !/(^|\.)google\.[a-z.]+$/.test(hostOf(d.url)))
    .map((d) => ({ title: (d.title || d.url).slice(0, 140), url: d.url, text: fold(`${d.title ?? ""} ${d.description ?? ""} ${d.url}`) }))
    .filter((d) => words.some((w) => d.text.includes(w)))
    .map((d) => ({ title: d.title, url: d.url, official: isOfficial(d.url), local: places.some((p) => d.text.includes(p)), social: isSocial(d.url) }));

  const rank = (h: (typeof hits)[number]) => Number(h.official) * 4 + Number(h.local) * 2 - Number(h.social) * 3;
  const relevant = hits.filter((h) => h.local || h.official);
  return (relevant.length ? relevant : hits.filter((h) => !h.social))
    .sort((a, b) => rank(b) - rank(a))
    .slice(0, 5)
    .map(({ title, url, official }) => ({ title, url, official }));
}

export async function verifyReport(i: VerifyInput): Promise<VerifyResult> {
  const base = heuristic(i);
  const heuristicResult = (): VerifyResult => ({
    trustScore: base.score,
    summary: `Verificación local: ${base.notes.join(", ")}.`,
    source: null,
    engine: "heuristic",
    status: statusFor(base.score),
    matches: [],
  });

  const apiKey = process.env.FIRECRAWL_API_KEY;
  if (!apiKey) return heuristicResult();

  try {
    const matches = await firecrawlSearch(i, apiKey);
    const official = matches.find((m) => m.official);
    if (!matches.length) {
      const score = clamp(base.score - 3);
      return {
        trustScore: score,
        summary: "Sin coincidencias públicas recientes para la zona; el score se apoya en la evidencia local.",
        source: null,
        engine: "firecrawl",
        status: statusFor(score),
        matches,
      };
    }
    const score = clamp(base.score + (official ? 22 : 10) + Math.min(matches.length - 1, 3) * 2);
    const host = (u: string) => new URL(u).hostname.replace(/^www\./, "");
    return {
      trustScore: score,
      summary: official
        ? `Coincide con fuente oficial (${host(official.url)}): ${official.title}`.slice(0, 220)
        : `Firecrawl halló ${matches.length} fuente(s) recientes de ${CATEGORIES[i.category].short.toLowerCase()} en la zona; principal: ${host(matches[0].url)}.`,
      source: (official ?? matches[0]).url,
      engine: "firecrawl",
      status: statusFor(score),
      matches,
    };
  } catch (e) {
    console.warn("[EcoPulse] Firecrawl no disponible, usando heurística:", e instanceof Error ? e.message : e);
    return heuristicResult();
  }
}
