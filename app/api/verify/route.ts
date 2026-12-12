import { NextResponse } from "next/server";
import { isCategory } from "@/lib/categories";
import { apiResponse, jsonError, readJson } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";
import { verifyReport } from "@/lib/server/verify";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function POST(req: Request) {
  return apiResponse("POST /api/verify", () => verifyRequest(req));
}

async function verifyRequest(req: Request) {
  await rateLimit(req, "verify");
  const body = await readJson(req);
  const { category, location_name, description, lat, lng, sha256 } = body;
  if (!isCategory(category)) return jsonError(400, "Categoría inválida");
  if (typeof lat !== "number" || typeof lng !== "number" || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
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
