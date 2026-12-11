import type { Connection } from "@solana/web3.js";

export type PreparedAnchor = {
  signature: string;
  transaction_b64: string;
  blockhash: string;
  last_valid_block_height: number;
  reward_lamports: number;
};

type ExpiryRpc = Pick<Connection, "getEpochInfo" | "getSignatureStatuses">;
type AnchorRpc = ExpiryRpc & Pick<Connection, "sendRawTransaction" | "confirmTransaction">;

function readAnchorHistory(rpc: ExpiryRpc, signature: string) {
  return rpc.getSignatureStatuses([signature], { searchTransactionHistory: true });
}

async function checkAnchorExpiry(rpc: ExpiryRpc, signature: string, lastValidBlockHeight: number) {
  const { blockHeight, absoluteSlot } = await rpc.getEpochInfo("finalized");
  if (blockHeight === undefined) return { status: null, expired: false };
  if (blockHeight <= lastValidBlockHeight) return null;
  const { context, value: [status] } = await readAnchorHistory(rpc, signature);
  return { status, expired: status === null && context.slot >= absoluteSlot };
}

export async function isExpiredSelfAnchor(rpc: ExpiryRpc, signature: string, lastValidBlockHeight: number) {
  return (await checkAnchorExpiry(rpc, signature, lastValidBlockHeight))?.expired ?? false;
}

export async function deliverAnchor(rpc: AnchorRpc, anchor: PreparedAnchor) {
  let { value: [status] } = await readAnchorHistory(rpc, anchor.signature);
  if (!status) {
    const expiry = await checkAnchorExpiry(rpc, anchor.signature, anchor.last_valid_block_height);
    if (expiry) {
      status = expiry.status;
      if (!status) return expiry.expired ? "expired" : "pending";
    }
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
