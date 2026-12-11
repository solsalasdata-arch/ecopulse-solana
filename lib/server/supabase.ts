import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { normalizeSupabaseUrl } from "../supabase-url";
import { ApiError } from "./http";

let client: SupabaseClient | null | undefined;

export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  if (process.env.ECOPULSE_DEMO_MODE === "1") return (client = null);
  const url = normalizeSupabaseUrl(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!process.env.SUPABASE_URL && !process.env.NEXT_PUBLIC_SUPABASE_URL && !key && !process.env.SOLANA_TREASURY_SECRET_KEY) {
    if (process.env.NODE_ENV === "production") {
      throw new ApiError(503, "Configurá Supabase o habilitá explícitamente el modo demo");
    }
    return (client = null);
  }
  if (!url || !key) throw new ApiError(503, "Configuración de almacenamiento incompleta");
  client = createClient(url, key, { auth: { persistSession: false } });
  return client;
}

export const SUPABASE_BUCKET = process.env.SUPABASE_BUCKET || "report-photos";
