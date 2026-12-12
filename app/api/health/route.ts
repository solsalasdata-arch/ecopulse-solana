import { NextResponse } from "next/server";
import { apiResponse } from "@/lib/server/http";
import { getSupabase } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export function GET() {
  return apiResponse("GET /api/health", async () => {
    let storage: "memory" | "supabase" | "unavailable" = "unavailable";
    let durableReachable = false;
    try {
      const sb = getSupabase();
      storage = sb ? "supabase" : "memory";
      if (sb) {
        const { error } = await sb.from("reports").select("id").limit(1).abortSignal(AbortSignal.timeout(2_000));
        durableReachable = !error;
      }
    } catch {
      // The probe returns a fixed, public response instead of upstream diagnostics.
    }
    const ok = storage === "memory" || durableReachable;
    return NextResponse.json({ ok, storage, durableReachable }, { status: ok ? 200 : 503 });
  });
}
