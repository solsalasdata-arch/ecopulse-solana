import type { Category, EcoReport } from "./types";

const VALID_HOURS: Record<Category, number> = { fire: 24, flood: 24, frost: 48, drought: 168 };

export function isActiveAlert(report: EcoReport, now = Date.now()) {
  const created = Date.parse(report.createdAt);
  return report.source === "citizen" && report.status === "verified" &&
    report.photoVerified && report.confirmations > 0 &&
    now >= created && now - created < VALID_HOURS[report.category] * 3_600_000;
}
