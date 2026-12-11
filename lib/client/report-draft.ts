import { isCategory, isSeverity } from "../categories";
import { approximateCoordinate } from "../report-location";
import type { Category, Severity } from "../types";

const KEY = "ecopulse:report-draft:v1";
const TTL = 7 * 24 * 3_600_000;

export type DraftLocation = { lat: number; lng: number; accuracy: number | null; source: "gps" | "manual" };
export type ReportDraft = {
  image: string | null;
  location: DraftLocation | null;
  category: Category | null;
  severity: Severity;
  description: string;
};
type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

export function saveReportDraft(storage: Storage, draft: ReportDraft, now = Date.now()) {
  const location = draft.location && {
    lat: approximateCoordinate(draft.location.lat),
    lng: approximateCoordinate(draft.location.lng),
    accuracy: null,
    source: "manual",
  };
  storage.setItem(KEY, JSON.stringify({
    expiresAt: now + TTL,
    image: draft.image,
    location,
    category: draft.category,
    severity: draft.severity,
    description: draft.description,
  }));
}

export function clearReportDraft(storage: Storage) {
  storage.removeItem(KEY);
}

export function readReportDraft(storage: Storage, now = Date.now()): ReportDraft | null {
  const raw = storage.getItem(KEY);
  if (!raw) return null;
  try {
    const { expiresAt, image, location, category, severity, description } = JSON.parse(raw);
    if (typeof expiresAt === "number" && expiresAt > now && expiresAt <= now + TTL &&
        (image === null || (typeof image === "string" && image.startsWith("data:image/jpeg;base64,"))) &&
        (location === null || (Number.isFinite(location?.lat) && Math.abs(location.lat) <= 90 &&
          Number.isFinite(location?.lng) && Math.abs(location.lng) <= 180 && location.source === "manual")) &&
        (category === null || isCategory(category)) && isSeverity(severity) && typeof description === "string") {
      return { image, location, category, severity, description: description.slice(0, 280) };
    }
  } catch { /* discard corrupt local data */ }
  clearReportDraft(storage);
  return null;
}
