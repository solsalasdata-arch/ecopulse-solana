import type { Connection } from "@solana/web3.js";

export type PreparedAnchor = {
  signature: string;
  transaction_b64: string;
  blockhash: string;
  last_valid_block_height: number;
  reward_lamports: number;
};

type AnchorRpc = Pick<Connection, "getSignatureStatuses" | "getBlockHeight" | "sendRawTransaction" | "confirmTransaction">;

export async function isExpiredSelfAnchor(
  rpc: Pick<AnchorRpc, "getBlockHeight" | "getSignatureStatuses">, signature: string, lastValidBlockHeight: number,
) {
  if (await rpc.getBlockHeight("finalized") <= lastValidBlockHeight) return false;
  const { value } = await rpc.getSignatureStatuses([signature], { searchTransactionHistory: true });
  return value[0] === null;
}

export async function deliverAnchor(rpc: AnchorRpc, anchor: PreparedAnchor) {
  const lookup = async () => (await rpc.getSignatureStatuses([anchor.signature], { searchTransactionHistory: true })).value[0];
  let status = await lookup();
  if (!status && await rpc.getBlockHeight("finalized") > anchor.last_valid_block_height) {
    status = await lookup();
    if (!status) return "expired";
  }
  if (status?.confirmationStatus === "finalized") return status.err ? "failed" : "finalized";

  const strategy = {
    signature: anchor.signature,
    blockhash: anchor.blockhash,
    lastValidBlockHeight: anchor.last_valid_block_height,
    abortSignal: AbortSignal.timeout(20_000),
  };
  try {
    if (!status) {
      const returnedSignature = await rpc.sendRawTransaction(Buffer.from(anchor.transaction_b64, "base64"), { preflightCommitment: "confirmed", maxRetries: 2 });
      if (returnedSignature !== anchor.signature) return "pending";
    }
    const result = await rpc.confirmTransaction(strategy, "finalized");
    return result.value.err ? "failed" : "finalized";
  } catch {
    return "pending";
  }
}
