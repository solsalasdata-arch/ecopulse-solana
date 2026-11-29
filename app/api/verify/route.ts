import { NextResponse } from "next/server";
import { isCategory } from "@/lib/categories";
import { jsonError } from "@/lib/server/http";
import { verifyReport } from "@/lib/server/verify";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return jsonError(400, "JSON inválido");
  const { category, location_name, description, lat, lng, sha256 } = body;
  if (!isCategory(category)) return jsonError(400, "Categoría inválida");
  if (typeof lat !== "number" || typeof lng !== "number" || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return jsonError(400, "Coordenadas inválidas");
  }
  const result = await verifyReport({
    category,
    locationName: typeof location_name === "string" ? location_name.slice(0, 120) : "",
    description: typeof description === "string" ? description.slice(0, 500) : "",
    lat,
    lng,
    sha256: typeof sha256 === "string" ? sha256 : null,
  });
  return NextResponse.json({
    ok: true,
    trust_score: result.trustScore,
    verification_summary: result.summary,
    verification_source: result.source,
    status: result.status,
    engine: result.engine,
    matches: result.matches,
    jurisdiction: result.jurisdiction ?? null,
    discarded: result.discarded ?? [],
  });
}
