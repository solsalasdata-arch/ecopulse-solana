import { NextResponse } from "next/server";
import { explorerTxUrl } from "@/lib/config";
import { jsonError } from "@/lib/server/http";
import { getReport, saveReport } from "@/lib/server/store";
import { getTreasury, parsePublicKey, sendAnchorTransaction, type AnchorPayload } from "@/lib/server/treasury";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const inFlight = new Set<string>();

export async function GET() {
  const treasury = getTreasury();
  return NextResponse.json({ ok: true, configured: !!treasury, treasury: treasury?.publicKey.toBase58() ?? null });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { reportId?: unknown };
  if (typeof body.reportId !== "string") return jsonError(400, "reportId requerido");

  const report = await getReport(body.reportId);
  if (!report) return jsonError(404, "Reporte no encontrado");
  if (report.signature) {
    return NextResponse.json({ ok: true, alreadyAnchored: true, signature: report.signature, explorerUrl: report.explorerUrl, report });
  }
  if (!getTreasury()) {
    return jsonError(503, "Treasury no configurada: definí SOLANA_TREASURY_SECRET_KEY (npm run treasury:generate)");
  }
  if (inFlight.has(report.id)) return jsonError(409, "Anclaje en curso");

  inFlight.add(report.id);
  try {
    const memo: AnchorPayload = { app: "EcoPulse", id: report.id, cat: report.category, sha256: report.sha256, score: report.trustScore };
    const recipient = parsePublicKey(report.walletAddress);
    const { signature, rewardLamports } = await sendAnchorTransaction(memo, recipient);
    const explorerUrl = explorerTxUrl(signature);
    const updated = { ...report, signature, explorerUrl, rewardLamports, status: "anchored" as const };
    await saveReport(updated);
    return NextResponse.json({ ok: true, signature, explorerUrl, rewardLamports, memo, report: updated });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[EcoPulse] anchor error:", msg);
    const lowFunds = /TREASURY_UNFUNDED|insufficient|0x1\b|debit an account|pay transaction fees|prior credit/i.test(msg);
    if (lowFunds) return jsonError(503, "Treasury sin fondos en Devnet: cargale SOL en faucet.solana.com");
    return jsonError(502, `Error enviando a Devnet: ${msg.split("\n")[0].slice(0, 160)}`);
  } finally {
    inFlight.delete(report.id);
  }
}
