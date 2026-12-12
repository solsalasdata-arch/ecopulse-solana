import { NextResponse } from "next/server";
import { apiResponse, isUuid, jsonError, readJson } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";
import { parsePublicKey } from "@/lib/server/treasury";
import { isWalletAction, issueChallenge } from "@/lib/server/wallet-auth";

export const runtime = "nodejs";

export function POST(req: Request) {
  return apiResponse("POST /api/wallet/challenge", async () => {
    await rateLimit(req, "challenge");
    const { walletAddress, action, reportId } = await readJson(req);
    const wallet = parsePublicKey(walletAddress);
    if (!wallet || !isWalletAction(action)) return jsonError(400, "Wallet o acción inválida");
    const target = action === "report:create" && reportId == null ? null : reportId;
    if (action === "report:create" ? target !== null : !isUuid(target)) return jsonError(400, "Reporte inválido");
    const challenge = await issueChallenge(req, wallet.toBase58(), action, isUuid(target) ? target : null);
    return NextResponse.json({ ok: true, challenge }, { headers: { "Cache-Control": "no-store" } });
  });
}
