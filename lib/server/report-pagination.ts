import { ApiError, isUuid } from "./http";

export const REPORT_PAGE_SIZE = 25;
export type ReportCursor = { createdAt: string; id: string };

export function encodeReportCursor(report: ReportCursor) {
  return Buffer.from(JSON.stringify([report.createdAt, report.id])).toString("base64url");
}

export function parseReportPage(url: URL) {
  const rawLimit = url.searchParams.get("limit") ?? String(REPORT_PAGE_SIZE);
  const limit = Number(rawLimit);
  if (!/^\d{1,2}$/.test(rawLimit) || limit < 1 || limit > 50) throw new ApiError(400, "Límite inválido");
  const raw = url.searchParams.get("cursor");
  if (raw === null) return { limit, cursor: null };
  try {
    if (!/^[A-Za-z0-9_-]{1,180}$/.test(raw)) throw new Error();
    const decoded: unknown = JSON.parse(Buffer.from(raw, "base64url").toString());
    if (!Array.isArray(decoded) || decoded.length !== 2) throw new Error();
    const [createdAt, id] = decoded;
    if (typeof createdAt !== "string" ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|\+00:00)$/.test(createdAt) ||
        !Number.isFinite(Date.parse(createdAt)) || !isUuid(id)) throw new Error();
    return { limit, cursor: { createdAt, id } };
  } catch {
    throw new ApiError(400, "Cursor inválido");
  }
}

export function compareMemoryReports(a: ReportCursor, b: ReportCursor) {
  return Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id.localeCompare(a.id);
}
