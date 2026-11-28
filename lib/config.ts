export const SOLANA_CLUSTER = "devnet" as const;
export const SOLANA_RPC_URL = process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";
export const MEMO_PROGRAM_ID = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";
export const REWARD_SOL = 0.005;
export const REWARD_LAMPORTS = 5_000_000;

export function explorerTxUrl(signature: string) {
  return `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
}

export function explorerAddressUrl(address: string) {
  return `https://explorer.solana.com/address/${address}?cluster=devnet`;
}

export function shortAddress(a: string | null | undefined, n = 4) {
  if (!a) return "—";
  return `${a.slice(0, n)}…${a.slice(-n)}`;
}

export const TREASURY_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_TREASURY_PUBLIC_KEY || "CKnXaY4tsgrx8RetpPTD1pck9Yf8mxZJSzoRGL2i7gS7";

/** Minimum reporter balance to pay a memo fee itself when the treasury is unfunded. */
export const MIN_SELF_ANCHOR_SOL = 0.00001;
