import "server-only";
import bs58 from "bs58";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import { MEMO_PROGRAM_ID, REWARD_LAMPORTS } from "../config";
import { matchesAnchorMemo, type anchorMemo } from "../anchor-memo";
import type { Category } from "../types";
import devnet from "../devnet.json";
import { isExpiredSelfAnchor } from "./anchor-delivery";
import { ApiError } from "./http";

let cached: Keypair | null | undefined;
const MIN_FEE_BUFFER = 1_000_000;

/** Accepts the secret key as a JSON byte array ("[12,34,...]") or a base58 string. */
export function getTreasury(): Keypair | null {
  if (process.env.ECOPULSE_DEMO_MODE === "1") return null;
  if (cached !== undefined) return cached;
  const raw = process.env.SOLANA_TREASURY_SECRET_KEY?.trim();
  if (!raw) return (cached = null);
  try {
    const bytes = raw.startsWith("[") ? Uint8Array.from(JSON.parse(raw) as number[]) : bs58.decode(raw);
    cached = Keypair.fromSecretKey(bytes);
  } catch {
    console.error("[EcoPulse] SOLANA_TREASURY_SECRET_KEY inválida");
    cached = null;
  }
  return cached;
}

function getConnection() {
  const url = process.env.SOLANA_RPC_URL || process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";
  return new Connection(url, "confirmed");
}

export async function getDevnetConnection() {
  const connection = getConnection();
  if (await connection.getGenesisHash() !== devnet.genesisHash) {
    throw new ApiError(503, "El RPC de Solana debe apuntar a Devnet");
  }
  return connection;
}

export function parsePublicKey(v: unknown): PublicKey | null {
  if (typeof v !== "string" || v.length < 32 || v.length > 44) return null;
  try {
    return new PublicKey(v);
  } catch {
    return null;
  }
}

/** True when the treasury can pay the reward plus fees. */
export async function getTreasuryStatus() {
  const treasury = getTreasury();
  if (!treasury) return { configured: false, funded: false, balance: 0 };
  const connection = await getDevnetConnection();
  const balance = await connection.getBalance(treasury.publicKey, "confirmed");
  return { configured: true, funded: balance >= REWARD_LAMPORTS + MIN_FEE_BUFFER, balance };
}

/**
 * Verifies a reporter-paid anchor: the tx must be confirmed without error, signed by the
 * reporter wallet and carry an EcoPulse memo with this report's id and SHA-256.
 */
export async function verifySelfAnchor(signature: string, expected: { id: string; category: Category; sha256: string; wallet: string }, lastValidBlockHeight?: number) {
  const connection = await getDevnetConnection();
  let tx = null;
  for (let attempt = 0; attempt < 5 && !tx; attempt++) {
    tx = await connection.getParsedTransaction(signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
    if (!tx && lastValidBlockHeight !== undefined && await isExpiredSelfAnchor(connection, signature, lastValidBlockHeight)) return "expired";
    if (!tx) await new Promise((r) => setTimeout(r, 1500));
  }
  if (!tx) throw new Error("Transacción no encontrada en Devnet");
  if (!tx.meta || tx.meta.err) throw new Error("La transacción falló on-chain");
  const signer = tx.transaction.message.accountKeys.find((k) => k.signer && k.pubkey.toBase58() === expected.wallet);
  if (!signer) throw new Error("La transacción no está firmada por la wallet del reporte");
  const memo = tx.transaction.message.instructions
    .filter((ix) => ix.programId.toBase58() === MEMO_PROGRAM_ID && "parsed" in ix)
    .map((ix) => {
      try {
        return JSON.parse(String((ix as { parsed: unknown }).parsed)) as unknown;
      } catch {
        return null;
      }
    })
    .find((m) => matchesAnchorMemo(m, expected));
  if (!memo) throw new Error("El memo no coincide con el reporte");
  return "verified";
}

export async function prepareTreasuryAnchor(connection: Connection, memo: ReturnType<typeof anchorMemo>, recipient: PublicKey) {
  const treasury = getTreasury();
  if (!treasury) throw new ApiError(503, "Tesorería no configurada");
  if (recipient.equals(treasury.publicKey)) throw new ApiError(403, "El destinatario no puede ser la tesorería");

  const block = await connection.getLatestBlockhash("confirmed");
  const tx = new Transaction({ feePayer: treasury.publicKey, ...block });
  tx.add(
    new TransactionInstruction({
      programId: new PublicKey(MEMO_PROGRAM_ID),
      keys: [{ pubkey: treasury.publicKey, isSigner: true, isWritable: false }],
      data: Buffer.from(JSON.stringify(memo), "utf8"),
    }),
  );

  const balance = await connection.getBalance(treasury.publicKey, "confirmed");
  if (balance < REWARD_LAMPORTS + MIN_FEE_BUFFER) throw new ApiError(503, "Tesorería sin fondos en Devnet");
  tx.add(SystemProgram.transfer({ fromPubkey: treasury.publicKey, toPubkey: recipient, lamports: REWARD_LAMPORTS }));
  tx.sign(treasury);
  if (!tx.signature) throw new ApiError(503, "No se pudo firmar el pago");
  return {
    signature: bs58.encode(tx.signature),
    transaction_b64: tx.serialize().toString("base64"),
    blockhash: block.blockhash,
    last_valid_block_height: block.lastValidBlockHeight,
    reward_lamports: REWARD_LAMPORTS,
  };
}
