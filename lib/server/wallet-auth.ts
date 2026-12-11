import "server-only";
import { WALLET_ACTIONS, type WalletAction, type WalletChallenge } from "../wallet-proof";
import { ApiError, isUuid } from "./http";
import { getSupabase } from "./supabase";
import { validWalletSignature } from "./wallet-signature";

const TTL_MS = 5 * 60_000;
const g = globalThis as typeof globalThis & { ecopulseChallenges?: Map<string, WalletChallenge> };
const demo = (g.ecopulseChallenges ??= new Map());

export function isWalletAction(value: unknown): value is WalletAction {
  return WALLET_ACTIONS.some((action) => action === value);
}

function requestOrigin(req: Request) {
  const url = new URL(req.url);
  const host = req.headers.get("host");
  if (!host) return url.origin;
  if (/[,\s/\\@?#]/.test(host)) throw new ApiError(400, "Origen inválido");
  try {
    return new URL(`${url.protocol}//${host}`).origin;
  } catch {
    throw new ApiError(400, "Origen inválido");
  }
}

export async function issueChallenge(req: Request, address: string, action: WalletAction, reportId: string | null) {
  const challenge = {
    address,
    action,
    reportId,
    origin: requestOrigin(req),
    nonce: crypto.randomUUID(),
    expiresAt: new Date(Date.now() + TTL_MS).toISOString(),
  };
  const sb = getSupabase();
  if (sb) {
    const { error } = await sb.from("wallet_challenges").insert({ nonce: challenge.nonce, challenge, expires_at: challenge.expiresAt });
    if (error) throw error;
  } else {
    for (const [nonce, previous] of demo) if (Date.parse(previous.expiresAt) <= Date.now()) demo.delete(nonce);
    demo.set(challenge.nonce, challenge);
  }
  return challenge;
}

export async function authorizeWallet(req: Request, address: string, action: WalletAction, reportId: string | null, proof: unknown) {
  const { nonce, signature } = (proof ?? {}) as { nonce?: unknown; signature?: unknown };
  if (!isUuid(nonce) || typeof signature !== "string") throw new ApiError(401, "Se requiere una firma de wallet");
  const invalid = () => new ApiError(401, "Firma inválida, vencida o ya usada");
  const sb = getSupabase();
  let challenge: WalletChallenge | undefined;
  if (sb) {
    const { data, error } = await sb.from("wallet_challenges").select("challenge").eq("nonce", nonce).maybeSingle();
    if (error) throw error;
    challenge = data?.challenge as WalletChallenge | undefined;
  } else {
    challenge = demo.get(nonce);
  }
  if (!challenge || challenge.address !== address || challenge.action !== action || challenge.reportId !== reportId ||
      challenge.origin !== requestOrigin(req) || Date.parse(challenge.expiresAt) <= Date.now() ||
      !validWalletSignature(challenge, signature)) throw invalid();
  if (sb) {
    const { data, error } = await sb.from("wallet_challenges").delete().eq("nonce", nonce).gt("expires_at", new Date().toISOString()).select("nonce").maybeSingle();
    if (error) throw error;
    if (!data) throw invalid();
  } else if (!demo.delete(nonce)) {
    throw invalid();
  }
}
