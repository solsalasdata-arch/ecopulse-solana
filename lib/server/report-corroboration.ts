import type { EcoReport } from "../types";

type Evidence = Pick<EcoReport, "source" | "photoVerified" | "walletAddress" | "category" | "createdAt" | "lat" | "lng">;

const MAX_AGE_MS = 6 * 60 * 60 * 1000;
const radians = (degrees: number) => degrees * Math.PI / 180;

function distanceKm(a: Evidence, b: Evidence) {
  const haversine = Math.sin(radians(b.lat - a.lat) / 2) ** 2
    + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(radians(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, haversine)));
}

export function countCorroborations(report: Evidence & Pick<EcoReport, "confirmedBy">, candidates: Iterable<Evidence>) {
  if (report.source !== "citizen" || !report.photoVerified || !report.walletAddress) return 0;
  const at = Date.parse(report.createdAt);
  const excluded = new Set([report.walletAddress, ...report.confirmedBy]);
  const corroborating = new Set<string>();
  for (const candidate of candidates) {
    const wallet = candidate.walletAddress;
    if (candidate.source === "citizen" && candidate.photoVerified && candidate.category === report.category
      && wallet && !excluded.has(wallet) && !corroborating.has(wallet)
      && Math.abs(Date.parse(candidate.createdAt) - at) <= MAX_AGE_MS
      && distanceKm(report, candidate) <= 5) {
      corroborating.add(wallet);
    }
  }
  return corroborating.size;
}
