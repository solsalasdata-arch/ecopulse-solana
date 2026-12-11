import "server-only";
import { CATEGORIES } from "../categories";
import type { Category, ReportStatus, Severity } from "../types";
import { fold, sourceScope, zoneFor, type ReportZone, type Scope } from "./jurisdiction";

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
  matches: { title: string; url: string; official: boolean; scope: Scope; local: boolean }[];
  /** Province (or country) the report was matched against, and hosts dropped for belonging to another one. */
  jurisdiction?: string | null;
  discarded?: string[];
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

const SOCIAL = /(^|\.)(facebook|instagram|x|twitter|tiktok|youtube|threads)\.com$|(^|\.)bsky\.app$/;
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
    notes.push(i.hasPhoto ? "SHA-256 de la foto publicada" : "formato SHA-256 válido");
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

/** Official-source hints; Firecrawl takes 8–16 s on site:-OR queries, so jurisdiction is filtered locally instead. */
const OFFICIAL_HINTS = "gobierno protección civil SMN";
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

const isGov = (host: string) => /\.(gob|gov)\.[a-z]{2}$/.test(host);

type Match = VerifyResult["matches"][number];

/**
 * Runs an official-sites query and a no-social news query in parallel. Sources from another
 * province or country are discarded; the rest are ranked provincial > national/global > local media.
 */
async function firecrawlSearch(i: VerifyInput, apiKey: string) {
  const zone = zoneFor(i.lat, i.lng, i.locationName);
  const place = i.locationName && !/^-?\d/.test(i.locationName) ? i.locationName.replace(/\(.*?\)/g, "").trim() : "";
  const province = zone.province?.name ?? "";
  const placeLower = fold(place);
  const query = [place, province && !placeLower.includes(fold(province)) ? province : ""].filter(Boolean).join(" ") || "Argentina";
  const places = [
    ...place.split(/[,·/]/).map((t) => fold(t.trim())).filter((t) => t.length > 2),
    ...(zone.province?.names ?? []),
  ];
  const signal = AbortSignal.timeout(FIRECRAWL_TIMEOUT_MS);
  const base = `${SEARCH_TERMS[i.category]} ${query}`;
  const settled = await Promise.allSettled([
    firecrawlQuery(`${base} ${OFFICIAL_HINTS} ${NO_SOCIAL}`, apiKey, signal),
    firecrawlQuery(`${base} ${NO_SOCIAL}`, apiKey, signal),
  ]);
  if (settled.every((r) => r.status === "rejected")) throw (settled[0] as PromiseRejectedResult).reason;

  const words = KEYWORDS[i.category].map(fold);
  const seen = new Set<string>();
  const discarded = new Set<string>();
  const hits = settled
    .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .filter((d): d is SearchHit & { url: string } => typeof d.url === "string" && !seen.has(d.url) && !!seen.add(d.url))
    .map((d) => ({ title: (d.title || d.url).slice(0, 140), url: d.url, host: hostOf(d.url), text: fold(`${d.title ?? ""} ${d.description ?? ""} ${d.url}`) }))
    .filter((d) => d.host && !/(^|\.)google\.[a-z.]+$/.test(d.host) && !isSocial(d.url))
    .filter((d) => words.some((w) => d.text.includes(w)))
    .flatMap((d) => {
      const scope = sourceScope(d.host, d.text, zone);
      if (scope === "foreign") {
        discarded.add(d.host);
        return [];
      }
      const local = places.some((p) => d.text.includes(p));
      const official = scope !== "unknown" || (isGov(d.host) && local);
      if (!official && !local) return [];
      return [{ title: d.title, url: d.url, official, scope, local }];
    });

  const weight: Record<Scope, number> = { provincial: 6, national: 4, global: 4, unknown: 0, foreign: -9 };
  const rank = (h: (typeof hits)[number]) => weight[h.scope] + Number(h.official) * 2 + Number(h.local) * 2;
  const matches: Match[] = hits
    .sort((a, b) => rank(b) - rank(a))
    .slice(0, 5)
    .map(({ title, url, official, scope, local }) => ({ title, url, official, scope, local }));
  return { matches, zone, discarded: [...discarded] };
}

const SCOPE_LABEL: Record<Scope, string> = {
  provincial: "oficial provincial",
  national: "oficial nacional",
  global: "global",
  unknown: "oficial",
  foreign: "",
};

function zoneLabel(z: ReportZone) {
  return z.province?.name ?? z.country ?? null;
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
    jurisdiction: zoneLabel(zoneFor(i.lat, i.lng, i.locationName)),
    discarded: [],
  });

  const apiKey = process.env.FIRECRAWL_API_KEY;
  if (!apiKey) return heuristicResult();

  try {
    const { matches, zone, discarded } = await firecrawlSearch(i, apiKey);
    const jurisdiction = zoneLabel(zone);
    const dropped = discarded.length ? ` Descartadas ${discarded.length} fuente(s) de otra jurisdicción (${discarded.slice(0, 2).join(", ")}).` : "";
    const best = matches[0];
    if (!best) {
      const score = clamp(base.score - 3 - (discarded.length ? 5 : 0));
      return {
        trustScore: score,
        summary: `Sin coincidencias públicas recientes para ${jurisdiction ?? "la zona"}; el score se apoya en la evidencia local.${dropped}`,
        source: null,
        engine: "firecrawl",
        status: statusFor(score),
        matches,
        jurisdiction,
        discarded,
      };
    }
    const provincial = best.official && best.scope === "provincial";
    const bonus = provincial ? 22 : best.official ? (best.local ? 18 : 12) : 10;
    let score = base.score + bonus + Math.min(matches.length - 1, 3) * 2;
    if (!provincial && discarded.length) score -= 5;
    if (!provincial) score = Math.min(score, 95);
    score = clamp(score);
    const lead = best.official
      ? `Coincide con fuente ${SCOPE_LABEL[best.scope]}${best.scope === "provincial" && jurisdiction ? ` de ${jurisdiction}` : ""} (${hostOf(best.url)}): ${best.title}`
      : `Firecrawl halló ${matches.length} fuente(s) recientes de ${CATEGORIES[i.category].short.toLowerCase()} en ${jurisdiction ?? "la zona"}; principal: ${hostOf(best.url)}.`;
    return {
      trustScore: score,
      summary: `${lead.slice(0, 220 - dropped.length)}${dropped}`,
      source: best.url,
      engine: "firecrawl",
      status: statusFor(score),
      matches,
      jurisdiction,
      discarded,
    };
  } catch (e) {
    console.warn("[EcoPulse] Firecrawl no disponible, usando heurística:", e instanceof Error ? e.message : e);
    return heuristicResult();
  }
}
