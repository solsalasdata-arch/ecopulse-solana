import { NextResponse } from "next/server";
import { anchorMemo } from "@/lib/anchor-memo";
import { explorerTxUrl } from "@/lib/config";
import { deliverAnchor } from "@/lib/server/anchor-delivery";
import { closeAnchor, getReservedAnchor, reserveAnchor } from "@/lib/server/anchor-journal";
import { ApiError, apiResponse, isUuid, jsonError, readJson } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";
import { finishAnchor, getReport } from "@/lib/server/store";
import { getSupabase } from "@/lib/server/supabase";
import { getDevnetConnection, getTreasury, getTreasuryStatus, parsePublicKey, prepareTreasuryAnchor, verifySelfAnchor } from "@/lib/server/treasury";
import { authorizeWallet } from "@/lib/server/wallet-auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

export function GET(req: Request) {
  return apiResponse("GET /api/solana/anchor", async () => {
    await rateLimit(req, "anchorStatus");
    const reportId = new URL(req.url).searchParams.get("reportId");
    if (reportId !== null) {
      if (!isUuid(reportId)) return jsonError(400, "Reporte inválido");
      const reserved = !!getSupabase() && !!(await getReservedAnchor(reportId));
      return NextResponse.json({ ok: true, reserved });
    }
    const treasury = getTreasury();
    if (treasury) getSupabase();
    const { configured, funded, balance } = await getTreasuryStatus();
    return NextResponse.json({ ok: true, configured, funded, balance, treasury: treasury?.publicKey.toBase58() ?? null });
  });
}

export function POST(req: Request) {
  return apiResponse("POST /api/solana/anchor", () => anchorRequest(req));
}

async function anchorRequest(req: Request) {
  await rateLimit(req, "anchor");
  const body = await readJson(req);
  if (!isUuid(body.reportId)) return jsonError(400, "reportId inválido");
  const report = await getReport(body.reportId);
  if (!report) return jsonError(404, "Reporte no encontrado");
  if (report.signature) {
    return NextResponse.json({ ok: true, alreadyAnchored: true, signature: report.signature, explorerUrl: report.explorerUrl, report });
  }
  if (typeof body.signature === "string") {
    if (!/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(body.signature)) return jsonError(400, "Firma inválida");
    if (!report.walletAddress) return jsonError(400, "El reporte no tiene wallet");
    const height = body.lastValidBlockHeight;
    if (height !== undefined && (typeof height !== "number" || !Number.isSafeInteger(height) || height <= 0)) {
      return jsonError(400, "Altura de bloque inválida");
    }
    try {
      const outcome = await verifySelfAnchor(body.signature, { id: report.id, category: report.category, sha256: report.sha256, wallet: report.walletAddress }, height);
      if (outcome === "expired") return jsonError(410, "El anclaje venció sin confirmarse. Podés intentar de nuevo.", { code: "SELF_ANCHOR_EXPIRED" });
    } catch (e) {
      if (e instanceof ApiError) throw e;
      return jsonError(422, "No se pudo verificar la transacción de Devnet");
    }
    const updated = await finishAnchor(report.id, body.signature, explorerTxUrl(body.signature), 0);
    return NextResponse.json({ ok: true, selfAnchored: true, signature: body.signature, explorerUrl: updated.explorerUrl, rewardLamports: 0, report: updated });
  }
  const recipient = parsePublicKey(report.walletAddress);
  if (!recipient || report.source !== "citizen" || !report.photoVerified || report.status !== "verified") {
    return jsonError(403, "La recompensa requiere un reporte ciudadano verificado con evidencia fotográfica validada");
  }
  const address = recipient.toBase58();
  await authorizeWallet(req, address, "report:anchor", report.id, body.proof);
  if (!getSupabase()) return jsonError(503, "Los pagos requieren almacenamiento persistente");

  const reserved = await getReservedAnchor(report.id);
  const closedMessage = "El pago patrocinado falló o venció. No se enviará otro pago para este reporte.";
  if (reserved?.state === "failed" || reserved?.state === "expired") return jsonError(409, closedMessage);
  const rpc = await getDevnetConnection();
  const anchor = reserved ?? await reserveAnchor(report.id, address, await prepareTreasuryAnchor(rpc, anchorMemo(report), recipient));
  if (anchor.state === "failed" || anchor.state === "expired") return jsonError(409, closedMessage);
  const outcome = await deliverAnchor(rpc, anchor);
  if (outcome === "pending") return jsonError(503, "Anclaje pendiente de confirmación; podés reintentar sin duplicar el pago");
  if (outcome !== "finalized") {
    await closeAnchor(report.id, anchor.signature, outcome);
    return jsonError(409, closedMessage);
  }

  const { signature, reward_lamports: rewardLamports } = anchor;
  const explorerUrl = explorerTxUrl(signature);
  const updated = await finishAnchor(report.id, signature, explorerUrl, rewardLamports);
  return NextResponse.json({ ok: true, signature, explorerUrl, rewardLamports, report: updated });
}
