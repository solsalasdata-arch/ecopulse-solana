import type { Category, EcoReport } from "./types";

const VALID_HOURS: Record<Category, number> = { fire: 24, flood: 24, frost: 48, drought: 168 };

export function isWithinAlertWindow(report: EcoReport, now = Date.now()) {
  const created = Date.parse(report.createdAt);
  return now >= created && now - created < VALID_HOURS[report.category] * 3_600_000;
}

export function isActiveAlert(report: EcoReport, now = Date.now()) {
  return report.source === "citizen" && report.status === "verified" &&
    report.photoVerified && (report.confirmations > 0 || (report.corroborations ?? 0) > 0) && isWithinAlertWindow(report, now);
}

export function isOperationalAlert(report: EcoReport, backend: "supabase" | "memory" | null, stale: boolean, now = Date.now()) {
  return backend === "supabase" && !stale && isActiveAlert(report, now);
}

export function isDemoReport(report: EcoReport, backend: "supabase" | "memory" | null) {
  return backend === "memory" || report.source === "seed";
}
