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

async function firecrawlSearch(i: VerifyInput, apiKey: string) {
  const zone = i.locationName && !/^-?\d/.test(i.locationName) ? i.locationName.replace(/\(.*?\)/g, "").trim() : "Argentina";
  const res = await fetch(FIRECRAWL_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: `${SEARCH_TERMS[i.category]} ${zone}`, limit: 5, lang: "es", tbs: "qdr:w" }),
    signal: AbortSignal.timeout(FIRECRAWL_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Firecrawl HTTP ${res.status}`);
  const json = (await res.json()) as { success?: boolean; data?: { url?: string; title?: string; description?: string }[] };
  if (json.success === false) throw new Error("Firecrawl success=false");
  const words = KEYWORDS[i.category];
  return (json.data ?? [])
    .filter((d): d is { url: string; title?: string; description?: string } => typeof d.url === "string")
    .map((d) => ({ title: (d.title || d.url).slice(0, 140), url: d.url, text: `${d.title ?? ""} ${d.description ?? ""}`.toLowerCase() }))
    .filter((d) => words.some((w) => d.text.includes(w)))
    .map(({ title, url }) => ({ title, url, official: isOfficial(url) }))
    .sort((a, b) => Number(b.official) - Number(a.official) || Number(isSocial(a.url)) - Number(isSocial(b.url)));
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
        : `Firecrawl halló ${matches.length} reporte(s) públicos recientes de ${CATEGORIES[i.category].short.toLowerCase()} en la zona.`,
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
