import "server-only";
import bs58 from "bs58";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import { MEMO_PROGRAM_ID, REWARD_LAMPORTS } from "../config";

let cached: Keypair | null | undefined;
const MIN_FEE_BUFFER = 1_000_000;

/** Accepts the secret key as a JSON byte array ("[12,34,...]") or a base58 string. */
export function getTreasury(): Keypair | null {
  if (cached !== undefined) return cached;
  const raw = process.env.SOLANA_TREASURY_SECRET_KEY?.trim();
  if (!raw) return (cached = null);
  try {
    const bytes = raw.startsWith("[") ? Uint8Array.from(JSON.parse(raw) as number[]) : bs58.decode(raw);
    cached = Keypair.fromSecretKey(bytes);
  } catch (e) {
    console.error("[EcoPulse] SOLANA_TREASURY_SECRET_KEY inválida:", e instanceof Error ? e.message : e);
    cached = null;
  }
  return cached;
}

export function getConnection() {
  const url = process.env.SOLANA_RPC_URL || process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";
  return new Connection(url, "confirmed");
}

export function parsePublicKey(v: unknown): PublicKey | null {
  if (typeof v !== "string") return null;
  try {
    return new PublicKey(v);
  } catch {
    return null;
  }
}

export interface AnchorPayload {
  app: "EcoPulse";
  id: string;
  cat: string;
  sha256: string;
  score: number;
}

export async function sendAnchorTransaction(memo: AnchorPayload, recipient: PublicKey | null) {
  const treasury = getTreasury();
  if (!treasury) throw new Error("TREASURY_NOT_CONFIGURED");
  const connection = getConnection();

  const tx = new Transaction();
  tx.add(
    new TransactionInstruction({
      programId: new PublicKey(MEMO_PROGRAM_ID),
      keys: [{ pubkey: treasury.publicKey, isSigner: true, isWritable: false }],
      data: Buffer.from(JSON.stringify(memo), "utf8"),
    }),
  );

  const rewardLamports = recipient && !recipient.equals(treasury.publicKey) ? REWARD_LAMPORTS : 0;
  const balance = await connection.getBalance(treasury.publicKey, "confirmed");
  if (balance < rewardLamports + MIN_FEE_BUFFER) throw new Error("TREASURY_UNFUNDED");
  if (rewardLamports > 0 && recipient) {
    tx.add(SystemProgram.transfer({ fromPubkey: treasury.publicKey, toPubkey: recipient, lamports: rewardLamports }));
  }

  const signature = await sendAndConfirmTransaction(connection, tx, [treasury], { commitment: "confirmed" });
  return { signature, rewardLamports, treasury: treasury.publicKey.toBase58() };
}
