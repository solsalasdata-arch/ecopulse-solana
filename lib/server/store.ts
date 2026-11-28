import "server-only";
import { CATEGORIES } from "../categories";
import { buildSeedReports, isSeedId } from "../seed";
import { TREASURY_PUBLIC_KEY } from "../config";
import type { EcoReport, ReportStatus } from "../types";
import { getSupabase, SUPABASE_BUCKET } from "./supabase";

export type StorageBackend = "supabase" | "memory";

const TABLE = "reports";

/** Exact column set of `public.reports` in Supabase. */
type Row = {
  id: string;
  category: string;
  severity: string;
  description: string | null;
  lat: number;
  lng: number;
  location_name: string | null;
  image_url: string | null;
  image_sha256: string;
  wallet_address: string;
  trust_score: number;
  verification_summary: string | null;
  verification_source: string | null;
  status: string | null;
  confirmations: number | null;
  reward_sol: number | null;
  tx_signature: string | null;
  explorer_url: string | null;
  created_at: string;
};

const STATUSES: ReportStatus[] = ["pending", "verified", "anchored"];

function toRow(r: EcoReport): Row {
  return {
    id: r.id,
    category: r.category,
    severity: r.severity,
    description: r.description,
    lat: r.lat,
    lng: r.lng,
    location_name: r.locationName,
    image_url: r.imageUrl,
    image_sha256: r.sha256,
    // Column is NOT NULL: network seeds are attributed to the treasury.
    wallet_address: r.walletAddress ?? TREASURY_PUBLIC_KEY,
    trust_score: r.trustScore,
    verification_summary: r.verificationSummary,
    verification_source: r.verificationSource,
    status: r.status,
    confirmations: r.confirmations,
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
  __ecopulseSupabaseSeeded?: boolean;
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
  const locationName = row.location_name || `${Number(row.lat).toFixed(3)}, ${Number(row.lng).toFixed(3)}`;
  const signature = row.tx_signature;
  return {
    id: row.id,
    category,
    severity: row.severity as EcoReport["severity"],
    title: extra?.title ?? `${CATEGORIES[category].label} en ${locationName.split(/[,(]/)[0].trim()}`,
    description: row.description ?? "",
    lat: Number(row.lat),
    lng: Number(row.lng),
    locationName,
    imageUrl: row.image_url,
    sha256: row.image_sha256,
    walletAddress: isSeedId(row.id) && row.wallet_address === TREASURY_PUBLIC_KEY ? null : row.wallet_address,
    trustScore: Number(row.trust_score ?? 0),
    verificationSummary: row.verification_summary,
    verificationSource: row.verification_source,
    status: STATUSES.includes(row.status as ReportStatus) ? (row.status as ReportStatus) : signature ? "anchored" : "pending",
    confirmations: Number(row.confirmations ?? 0),
    confirmedBy: extra?.confirmedBy ?? [],
    gpsAccuracy: extra?.gpsAccuracy ?? null,
    metrics: extra?.metrics ?? [{ label: "Evidencia", value: row.image_url ? "Foto + SHA-256" : "Solo hash" }],
    source: isSeedId(row.id) ? "seed" : "citizen",
    createdAt: row.created_at,
    signature,
    explorerUrl: row.explorer_url,
    rewardLamports: Math.round(Number(row.reward_sol ?? 0) * 1e9),
  };
}

function warn(op: string, err: unknown) {
  const msg = err && typeof err === "object" && "message" in err ? (err as { message: string }).message : String(err);
  console.warn(`[EcoPulse] Supabase ${op} falló, usando memoria:`, msg);
}

async function ensureSupabaseSeed() {
  const sb = getSupabase();
  if (!sb || g.__ecopulseSupabaseSeeded) return;
  const { count, error } = await sb.from(TABLE).select("id", { count: "exact", head: true });
  if (error) throw error;
  if (!count) {
    const { error: insErr } = await sb.from(TABLE).upsert(Array.from(seeds().values()).map(toRow));
    if (insErr) throw insErr;
  }
  g.__ecopulseSupabaseSeeded = true;
}

export function storageBackend(): StorageBackend {
  return getSupabase() ? "supabase" : "memory";
}

export async function listReports(): Promise<{ reports: EcoReport[]; backend: StorageBackend }> {
  const sb = getSupabase();
  if (sb) {
    try {
      await ensureSupabaseSeed();
      const { data, error } = await sb.from(TABLE).select("*").order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      return { reports: (data as Row[]).map(fromRow), backend: "supabase" };
    } catch (e) {
      warn("select", e);
    }
  }
  const reports = Array.from(memory().values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { reports, backend: "memory" };
}

export async function getReport(id: string): Promise<EcoReport | null> {
  const sb = getSupabase();
  if (sb) {
    try {
      const { data, error } = await sb.from(TABLE).select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      if (data) return fromRow(data as Row);
    } catch (e) {
      warn("get", e);
    }
  }
  return memory().get(id) ?? null;
}

export async function findCitizenReportByHash(sha256: string): Promise<EcoReport | null> {
  const sb = getSupabase();
  if (sb) {
    try {
      const { data, error } = await sb.from(TABLE).select("*").eq("image_sha256", sha256).limit(5);
      if (error) throw error;
      const hit = (data as Row[] | null)?.find((row) => !isSeedId(row.id));
      return hit ? fromRow(hit) : null;
    } catch (e) {
      warn("hash lookup", e);
    }
  }
  return Array.from(memory().values()).find((r) => r.source === "citizen" && r.sha256 === sha256) ?? null;
}

export async function saveReport(report: EcoReport): Promise<StorageBackend> {
  memory().set(report.id, report);
  const sb = getSupabase();
  if (sb) {
    try {
      const { error } = await sb.from(TABLE).upsert(toRow(report));
      if (error) throw error;
      return "supabase";
    } catch (e) {
      warn("upsert", e);
    }
  }
  return "memory";
}

/** Uploads a data URL image to the public Supabase bucket. Returns its public URL, or the data URL as fallback. */
export async function storeImage(id: string, dataUrl: string): Promise<string> {
  const sb = getSupabase();
  const match = /^data:(image\/[a-z+.-]+);base64,(.+)$/i.exec(dataUrl);
  if (!sb || !match) return dataUrl;
  try {
    const [, mime, b64] = match;
    const ext = mime.split("/")[1].replace("jpeg", "jpg").replace("+xml", "");
    const path = `${new Date().toISOString().slice(0, 10)}/${id}.${ext}`;
    const { error } = await sb.storage.from(SUPABASE_BUCKET).upload(path, Buffer.from(b64, "base64"), {
      contentType: mime,
      upsert: true,
    });
    if (error) throw error;
    return sb.storage.from(SUPABASE_BUCKET).getPublicUrl(path).data.publicUrl;
  } catch (e) {
    warn("storage upload", e);
    return dataUrl;
  }
}
