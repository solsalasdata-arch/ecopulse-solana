import { NextResponse } from "next/server";
import { apiResponse, isUuid, jsonError, readJson } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";
import { confirmReport, getReport } from "@/lib/server/store";
import { parsePublicKey } from "@/lib/server/treasury";
import { authorizeWallet } from "@/lib/server/wallet-auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return apiResponse("POST /api/reports/[id]/confirm", async () => {
    await rateLimit(req, "confirm");
    const { id } = await params;
    if (!isUuid(id) || !(await getReport(id))) return jsonError(404, "Reporte no encontrado");
    const body = await readJson(req);
    const wallet = parsePublicKey(body.walletAddress);
    if (!wallet) return jsonError(400, "Conectá una wallet para confirmar");
    const address = wallet.toBase58();
    await authorizeWallet(req, address, "report:confirm", id, body.proof);
    return NextResponse.json({ ok: true, report: await confirmReport(id, address) });
  });
}
