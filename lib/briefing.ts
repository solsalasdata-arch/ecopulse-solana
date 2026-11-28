import { CATEGORIES, SEVERITIES } from "./categories";
import type { EcoReport } from "./types";

export const BRIEFING_MAX_WORDS = 45;

export function bySeverity(a: EcoReport, b: EcoReport) {
  return (
    SEVERITIES[b.severity].rank - SEVERITIES[a.severity].rank ||
    b.trustScore - a.trustScore ||
    b.createdAt.localeCompare(a.createdAt)
  );
}

function limitWords(text: string, max: number) {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= max) return words.join(" ");
  return `${words.slice(0, max).join(" ").replace(/[,;:]$/, "")}.`;
}

const place = (r: EcoReport) => r.locationName.split(/[,(]/)[0].trim();

/** Concise safety briefing (≤45 words) with the 3 most severe active alerts. */
export function buildBriefing(reports: EcoReport[], zoneLabel: string) {
  const top = reports.filter((r) => r.severity !== "low").sort(bySeverity).slice(0, 3);
  if (!top.length) return `EcoPulse, ${zoneLabel}: sin alertas activas relevantes. Mantené la app abierta para avisos en vivo.`;
  const items = top.map(
    (r) => `${CATEGORIES[r.category].short.toLowerCase()} ${SEVERITIES[r.severity].label.toLowerCase()} en ${place(r)}`,
  );
  const text = `EcoPulse, ${zoneLabel}. Prioridades: ${items.join("; ")}. Evitá esas zonas, seguí a Defensa Civil y confirmá solo lo que veas.`;
  return limitWords(text, BRIEFING_MAX_WORDS);
}

export function reportSpeechText(r: EcoReport) {
  const metrics = r.metrics.slice(0, 3).map((m) => `${m.label}: ${m.value}`).join(". ");
  return `${CATEGORIES[r.category].label}, severidad ${SEVERITIES[r.severity].label}, en ${place(r)}. ${r.title}. ${metrics}. Confianza ${r.trustScore} sobre 100.`;
}
