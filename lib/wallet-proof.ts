export const WALLET_ACTIONS = ["report:create", "report:confirm", "report:anchor", "report:delete"] as const;
export type WalletAction = (typeof WALLET_ACTIONS)[number];
export type WalletProof = { nonce: string; signature: string };
export type SignMessage = (message: Uint8Array, address: string) => Promise<Uint8Array>;

export interface WalletChallenge {
  address: string;
  action: WalletAction;
  reportId: string | null;
  origin: string;
  nonce: string;
  expiresAt: string;
}

export function challengeMessage(c: WalletChallenge) {
  return [
    "EcoPulse — autorización de wallet (Solana Devnet)",
    `Origen: ${c.origin}`,
    `Wallet: ${c.address}`,
    `Acción: ${c.action}`,
    `Reporte: ${c.reportId ?? "nuevo"}`,
    `Nonce: ${c.nonce}`,
    `Vence: ${c.expiresAt}`,
  ].join("\n");
}
