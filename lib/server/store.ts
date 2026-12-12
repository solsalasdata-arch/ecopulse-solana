import "server-only";
import { CATEGORIES } from "../categories";
import { buildSeedReports, isSeedId } from "../seed";
import { TREASURY_PUBLIC_KEY } from "../config";
import { approximateCoordinate } from "../report-location";
import { normalizeSupabaseUrl } from "../supabase-url";
import { bumpTrustScore } from "../trust";
import type { EcoReport } from "../types";
import { ApiError } from "./http";
import { countCorroborations } from "./report-corroboration";
import { compareMemoryReports, encodeReportCursor, REPORT_PAGE_SIZE, type ReportCursor } from "./report-pagination";
import { getSupabase, SUPABASE_BUCKET } from "./supabase";

export type StorageBackend = "supabase" | "memory";

const TABLE = "reports";
const PHOTO_TTL_MS = 90 * 24 * 3_600_000;

/** Exact column set of `public.reports` in Supabase. */
type Row = {
  id: string;
  category: string;
  severity: string;
  description: string | null;
  lat: number;
  lng: number;
  gps_accuracy: number | null;
  location_name: string | null;
  image_url: string | null;
  photo_verified: boolean;
  image_sha256: string;
  wallet_address: string;
  trust_score: number;
  verification_summary: string | null;
  verification_source: string | null;
  status: string | null;
  confirmations: number | null;
  confirmed_by: string[] | null;
  reward_sol: number | null;
  tx_signature: string | null;
  explorer_url: string | null;
  created_at: string;
};

function toRow(r: EcoReport): Row {
  return {
    id: r.id,
    category: r.category,
    severity: r.severity,
    description: r.description,
    lat: r.lat,
    lng: r.lng,
    gps_accuracy: r.gpsAccuracy,
    location_name: r.locationName,
    image_url: r.imageUrl,
    photo_verified: r.photoVerified,
    image_sha256: r.sha256,
    // Column is NOT NULL: network seeds are attributed to the treasury.
    wallet_address: r.walletAddress ?? TREASURY_PUBLIC_KEY,
    trust_score: r.trustScore,
    verification_summary: r.verificationSummary,
    verification_source: r.verificationSource,
    status: r.status,
    confirmations: r.confirmations,
    confirmed_by: r.confirmedBy,
    reward_sol: r.rewardLamports / 1e9,
    tx_signature: r.signature,
    explorer_url: r.explorerUrl,
    created_at: r.createdAt,
  };
}

/* ---------- in-memory store (fallback + cache of fields not in the table) ---------- */

const g = globalThis as unknown as {
  __ecopulseMemory?: Map<string, EcoReport>;
  __ecopulseSeeds?: Map<string, EcoReport>;
};

function seeds(): Map<string, EcoReport> {
  if (!g.__ecopulseSeeds) g.__ecopulseSeeds = new Map(buildSeedReports().map((r) => [r.id, r]));
  return g.__ecopulseSeeds;
}

function memory(): Map<string, EcoReport> {
  if (!g.__ecopulseMemory) g.__ecopulseMemory = new Map(seeds());
  return g.__ecopulseMemory;
}

function fromRow(row: Row): EcoReport {
  const category = (row.category in CATEGORIES ? row.category : "fire") as EcoReport["category"];
  const extra = memory().get(row.id) ?? seeds().get(row.id);
  const lat = isSeedId(row.id) ? Number(row.lat) : approximateCoordinate(Number(row.lat));
  const lng = isSeedId(row.id) ? Number(row.lng) : approximateCoordinate(Number(row.lng));
  const locationName = row.location_name && !/^-?\d+(?:\.\d+)?,\s*-?\d+(?:\.\d+)?$/.test(row.location_name)
    ? row.location_name : `${lat}, ${lng}`;
  const signature = row.tx_signature;
  const gpsAccuracy = row.gps_accuracy ?? extra?.gpsAccuracy ?? null;
  return {
    id: row.id,
    category,
    severity: row.severity as EcoReport["severity"],
    title: extra?.title ?? `${CATEGORIES[category].label} en ${locationName.split(/[,(]/)[0].trim()}`,
    description: row.description ?? "",
    lat,
    lng,
    locationName,
    imageUrl: null,
    photoVerified: row.photo_verified,
    sha256: row.image_sha256,
    walletAddress: isSeedId(row.id) && row.wallet_address === TREASURY_PUBLIC_KEY ? null : row.wallet_address,
    trustScore: Number(row.trust_score ?? 0),
    verificationSummary: row.verification_summary,
    verificationSource: row.verification_source,
    status: row.status === "verified" ? "verified" : "pending",
    confirmations: Number(row.confirmations ?? 0),
    confirmedBy: row.confirmed_by ?? [],
    gpsAccuracy,
    metrics: extra?.metrics ?? [
      ...(gpsAccuracy == null ? [] : [{ label: "Precisión GPS", value: `±${gpsAccuracy} m` }]),
      { label: "Evidencia", value: row.image_url ? "Foto + SHA-256" : "Solo hash" },
    ],
    source: isSeedId(row.id) ? "seed" : "citizen",
    createdAt: row.created_at,
    signature,
    explorerUrl: row.explorer_url,
    rewardLamports: Math.round(Number(row.reward_sol ?? 0) * 1e9),
  };
}

export async function listReports({ limit = REPORT_PAGE_SIZE, cursor = null }: { limit?: number; cursor?: ReportCursor | null } = {}) {
  const sb = getSupabase();
  let reports: EcoReport[];
  if (sb) {
    let query = sb.from(TABLE).select("*").is("deleted_at", null).not("id", "in", `(${[...seeds().keys()].join(",")})`);
    if (cursor) query = query.or(`created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`);
    const { data, error } = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).limit(limit + 1);
    if (error) throw error;
    reports = (data as Row[]).map(fromRow);
  } else {
    reports = [...memory().values()].sort(compareMemoryReports)
      .filter((report) => !cursor || compareMemoryReports(report, cursor) > 0).slice(0, limit + 1);
  }
  const backend: StorageBackend = sb ? "supabase" : "memory";
  const next = reports.length > limit ? reports[limit - 1] : null;
  reports = reports.slice(0, limit);
  if (sb && reports.length) {
    const { data, error } = await sb.rpc("eco_corroborations", { p_ids: reports.map((r) => r.id) });
    if (error) throw error;
    const counts = new Map((data as { report_id: string; corroborations: number }[]).map((row) => [row.report_id, row.corroborations]));
    reports = reports.map((r) => ({ ...r, corroborations: counts.get(r.id) ?? 0 }));
  } else if (!sb) {
    const stored = memory();
    reports = reports.map((report) => ({ ...report, corroborations: countCorroborations(report, stored.values()) }));
  }
  return { reports, backend, nextCursor: next ? encodeReportCursor(next) : null, next };
}

async function getReportRow(id: string) {
  const sb = getSupabase();
  if (!sb || isSeedId(id)) return null;
  const { data, error } = await sb.from(TABLE).select("*").eq("id", id).is("deleted_at", null).maybeSingle();
  if (error) throw error;
  return data as Row | null;
}

export async function getReport(id: string): Promise<EcoReport | null> {
  if (getSupabase()) {
    const row = await getReportRow(id);
    return row ? fromRow(row) : null;
  }
  return memory().get(id) ?? null;
}

export async function getReportPhoto(id: string): Promise<{ imageUrl: string | null } | null> {
  const sb = getSupabase();
  if (!sb) {
    const report = memory().get(id);
    return report ? { imageUrl: report.imageUrl } : null;
  }
  const row = await getReportRow(id);
  if (!row) return null;
  const remainingMs = Date.parse(row.created_at) + PHOTO_TTL_MS - Date.now();
  const expiresIn = Math.min(60, Math.floor(remainingMs / 1000));
  if (!row.image_url || !(expiresIn > 0)) return { imageUrl: null };

  const origin = normalizeSupabaseUrl(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL);
  const prefix = `${origin}/storage/v1/object/public/`;
  if (!row.image_url.startsWith(prefix)) return { imageUrl: null };
  const match = /^([A-Za-z0-9._-]+)\/(\d{4}-\d{2}-\d{2}\/[\da-f-]+\.[A-Za-z0-9.+-]+)$/.exec(row.image_url.slice(prefix.length));
  if (!match || !match[2].split("/")[1].startsWith(`${id}.`)) return { imageUrl: null };
  const { data, error } = await sb.storage.from(match[1]).createSignedUrl(match[2], expiresIn);
  if (error) throw new ApiError(503, "No se pudo cargar la foto del reporte");
  return { imageUrl: data.signedUrl };
}

export async function deleteReport(id: string, wallet: string) {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb.rpc("delete_eco_report", { p_report: id, p_wallet: wallet });
    if (error?.code === "PT409") throw new ApiError(409, "Conciliá el anclaje patrocinado antes de borrar el reporte.");
    if (error) throw error;
    return data === true;
  }
  const report = memory().get(id);
  return report?.source === "citizen" && report.walletAddress === wallet && memory().delete(id);
}

export async function findCitizenReportByHash(sha256: string): Promise<EcoReport | null> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb.from(TABLE).select("*").eq("image_sha256", sha256).eq("photo_verified", true).is("deleted_at", null).maybeSingle();
    if (error) throw error;
    return data ? fromRow(data as Row) : null;
  }
  return Array.from(memory().values()).find((r) => r.source === "citizen" && r.sha256 === sha256) ?? null;
}

export async function createReport(report: EcoReport): Promise<StorageBackend | null> {
  const sb = getSupabase();
  if (sb) {
    const { error } = await sb.from(TABLE).insert(toRow(report));
    if (error?.code === "23505") return null;
    if (error) throw error;
    return "supabase";
  }
  if (Array.from(memory().values()).some((entry) => entry.photoVerified && entry.sha256 === report.sha256)) return null;
  memory().set(report.id, report);
  return "memory";
}

export async function confirmReport(id: string, address: string) {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb.rpc("confirm_eco_report", { p_report: id, p_wallet: address }).maybeSingle();
    if (error) throw error;
    if (!data) throw new ApiError(409, "No podés confirmar tu propio reporte o ya lo confirmaste");
    return fromRow(data as Row);
  }
  const report = memory().get(id);
  if (!report) throw new ApiError(404, "Reporte no encontrado");
  if (report.walletAddress === address || report.confirmedBy.includes(address)) {
    throw new ApiError(409, "No podés confirmar tu propio reporte o ya lo confirmaste");
  }
  const confirmations = report.confirmations + 1;
  const trustScore = bumpTrustScore(report.trustScore, confirmations);
  const status = report.status === "pending" && trustScore >= 70 ? "verified" : report.status;
  const updated = { ...report, confirmations, trustScore, status, confirmedBy: [...report.confirmedBy, address] } satisfies EcoReport;
  memory().set(id, updated);
  return updated;
}

export async function finishAnchor(id: string, signature: string, explorerUrl: string, rewardLamports: number) {
  const sb = getSupabase();
  if (sb) {
    const { error } = await sb.rpc("finish_eco_anchor", { p_report: id, p_signature: signature, p_url: explorerUrl, p_lamports: rewardLamports });
    if (error) throw error;
    const report = await getReport(id);
    if (report?.signature !== signature) throw new ApiError(409, "El reporte ya tiene otro anclaje en curso o registrado");
    return report;
  }
  const report = memory().get(id);
  if (!report) throw new ApiError(404, "Reporte no encontrado");
  if (report.signature && report.signature !== signature) throw new ApiError(409, "El reporte ya tiene otro anclaje");
  const updated = { ...report, signature, explorerUrl, rewardLamports } satisfies EcoReport;
  memory().set(id, updated);
  return updated;
}

export async function storeImage(id: string, bytes: Buffer) {
  const sb = getSupabase();
  if (!sb) return { url: `data:image/jpeg;base64,${bytes.toString("base64")}`, remove: async () => undefined };
  const bucket = sb.storage.from(SUPABASE_BUCKET);
  const path = `${new Date().toISOString().slice(0, 10)}/${id}.jpg`;
  const { error } = await bucket.upload(path, bytes, { contentType: "image/jpeg", cacheControl: "0", upsert: false });
  if (error) throw error;
  return {
    url: bucket.getPublicUrl(path).data.publicUrl,
    remove: async () => {
      const { error } = await bucket.remove([path]);
      if (error) console.warn("[EcoPulse] No se pudo limpiar una foto duplicada");
    },
  };
}
