import { NextResponse } from "next/server";
import { apiResponse, isUuid, jsonError, readJson } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";
import { deleteReport, getReportPhoto } from "@/lib/server/store";
import { parsePublicKey } from "@/lib/server/treasury";
import { authorizeWallet } from "@/lib/server/wallet-auth";

export function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return apiResponse("GET /api/reports/[id]", async () => {
    await rateLimit(req, "reportPhoto");
    const { id } = await params;
    const photo = isUuid(id) ? await getReportPhoto(id) : null;
    if (!photo) return jsonError(404, "Reporte no encontrado");
    return NextResponse.json({ ok: true, ...photo }, { headers: { "Cache-Control": "no-store" } });
  });
}

export function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return apiResponse("DELETE /api/reports/[id]", async () => {
    await rateLimit(req, "delete");
    const { id } = await params;
    if (!isUuid(id)) return jsonError(404, "Reporte no encontrado");
    const { walletAddress, proof } = await readJson(req);
    const wallet = parsePublicKey(walletAddress)?.toBase58();
    if (!wallet) return jsonError(400, "Wallet inválida");
    await authorizeWallet(req, wallet, "report:delete", id, proof);
    if (!await deleteReport(id, wallet)) return jsonError(404, "Reporte no encontrado");
    return NextResponse.json({ ok: true });
  });
}
