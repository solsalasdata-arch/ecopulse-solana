import { NextResponse } from "next/server";
import { jsonError } from "@/lib/server/http";
import { getReport, saveReport } from "@/lib/server/store";
import { parsePublicKey } from "@/lib/server/treasury";
import { bumpTrustScore } from "@/lib/trust";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const body = (await req.json().catch(() => ({}))) as { walletAddress?: unknown };
  const wallet = parsePublicKey(body.walletAddress);
  if (!wallet) return jsonError(400, "Conectá una wallet para confirmar");

  const report = await getReport(params.id);
  if (!report) return jsonError(404, "Reporte no encontrado");

  const addr = wallet.toBase58();
  if (report.walletAddress === addr) return jsonError(409, "No podés confirmar tu propio reporte");
  if (report.confirmedBy.includes(addr)) return jsonError(409, "Ya confirmaste este evento");

  const confirmations = report.confirmations + 1;
  const trustScore = bumpTrustScore(report.trustScore, confirmations);
  const updated = {
    ...report,
    status: report.status === "pending" && trustScore >= 70 ? ("verified" as const) : report.status,
    confirmations,
    confirmedBy: [...report.confirmedBy, addr],
    trustScore,
  };
  await saveReport(updated);
  return NextResponse.json({ ok: true, report: updated });
}
