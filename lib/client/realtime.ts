import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { normalizeSupabaseUrl } from "../supabase-url";

let client: SupabaseClient | null | undefined;

/** Browser Supabase client (anon key) used only for Realtime; null when not configured. */
export function getRealtimeClient(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  client = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
  return client;
}
