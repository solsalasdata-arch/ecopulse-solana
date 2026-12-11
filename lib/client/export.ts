import { CATEGORIES, SEVERITIES } from "../categories";
import { approximateCoordinate } from "../report-location";
import type { EcoReport } from "../types";

function download(name: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function toGeoJSON(reports: EcoReport[]) {
  return {
    type: "FeatureCollection",
    name: "ecopulse-dataset",
    generatedAt: new Date().toISOString(),
    features: reports.map((r) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [approximateCoordinate(r.lng), approximateCoordinate(r.lat)] },
      properties: {
        id: r.id,
        category: r.category,
        categoryLabel: CATEGORIES[r.category].label,
        severity: r.severity,
        severityLabel: SEVERITIES[r.severity].label,
        title: r.title,
        description: r.description,
        trustScore: r.trustScore,
        status: r.status,
        verificationSummary: r.verificationSummary,
        verificationSource: r.verificationSource,
        confirmations: r.confirmations,
        sha256: r.sha256,
        source: r.source,
        createdAt: r.createdAt,
        solanaSignature: r.signature,
        explorerUrl: r.explorerUrl,
      },
    })),
  };
}

function csvCell(v: unknown) {
  let s = v == null ? "" : String(v);
  if (typeof v === "string" && /^(?:\s*[=+\-@]|[\t\r\n])/.test(s)) s = `'${s}`;
  return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCSV(reports: EcoReport[]) {
  const header = ["id", "category", "severity", "title", "description", "lat", "lng", "trust_score", "status", "verification_summary", "verification_source", "confirmations", "sha256", "source", "created_at", "solana_signature", "explorer_url"];
  const rows = reports.map((r) =>
    [r.id, r.category, r.severity, r.title, r.description, approximateCoordinate(r.lat), approximateCoordinate(r.lng), r.trustScore, r.status, r.verificationSummary, r.verificationSource, r.confirmations, r.sha256, r.source, r.createdAt, r.signature, r.explorerUrl]
      .map(csvCell)
      .join(","),
  );
  return [header.join(","), ...rows].join("\n");
}

export function exportDataset(reports: EcoReport[], format: "geojson" | "csv") {
  const stamp = new Date().toISOString().slice(0, 10);
  if (format === "geojson") {
    download(`ecopulse-${stamp}.geojson`, JSON.stringify(toGeoJSON(reports), null, 2), "application/geo+json");
  } else {
    download(`ecopulse-${stamp}.csv`, toCSV(reports), "text/csv;charset=utf-8");
  }
}
