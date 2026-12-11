import "server-only";
import { createHash } from "node:crypto";
import { ApiError } from "./http";
import { getSupabase } from "./supabase";

const LIMITS = {
  challenge: [24, 240],
  report: [4, 60],
  delete: [6, 90],
  confirm: [12, 240],
  anchor: [6, 90],
  anchorStatus: [30, 600],
  verify: [6, 60],
  voice: [8, 90],
} as const;

const g = globalThis as typeof globalThis & { ecopulseRate?: Map<string, number> };
const demo = (g.ecopulseRate ??= new Map());

export async function rateLimit(req: Request, action: keyof typeof LIMITS) {
  const ip = process.env.VERCEL ? req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() : null;
  const actor = createHash("sha256").update(ip || "unknown").digest("hex");
  const [perIp, global] = LIMITS[action];
  const window = Math.floor(Date.now() / 60_000);
  const sb = getSupabase();
  let allowed: boolean;
  if (sb) {
    const { data, error } = await sb.rpc("take_api_quota", { p_action: action, p_actor: actor, p_window: window, p_limit: perIp, p_global_limit: global });
    if (error) throw error;
    allowed = data === true;
  } else {
    for (const key of demo.keys()) if (!key.startsWith(`${window}:`)) demo.delete(key);
    const mine = `${window}:${action}:${actor}`;
    const total = `${window}:${action}`;
    const count = demo.get(mine) ?? 0;
    const totalCount = demo.get(total) ?? 0;
    allowed = count < perIp && totalCount < global;
    if (allowed) {
      demo.set(mine, count + 1);
      demo.set(total, totalCount + 1);
    }
  }
  if (!allowed) throw new ApiError(429, "Demasiadas solicitudes. Reintentá en un minuto.");
}
