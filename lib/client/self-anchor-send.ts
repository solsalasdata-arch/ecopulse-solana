import { SendTransactionError } from "@solana/web3.js";
import type { SubmittedSelfAnchor } from "../anchor-memo";

export type RememberSelfAnchor = (anchor: SubmittedSelfAnchor | null) => void;

export async function sendSelfAnchor(anchor: SubmittedSelfAnchor, remember: RememberSelfAnchor, send: () => Promise<unknown>) {
  remember(anchor);
  try {
    await send();
  } catch (error) {
    if (error instanceof SendTransactionError) {
      const { message } = error.transactionError;
      if (/^(Transaction simulation failed:|Transaction signature verification failure|Transaction failed to sanitize)/i.test(message)
          && !/already (?:been )?processed/i.test(message)) remember(null);
    }
    throw error;
  }
}
