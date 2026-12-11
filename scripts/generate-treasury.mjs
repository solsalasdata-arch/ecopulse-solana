#!/usr/bin/env node
/**
 * Genera una Treasury Wallet para Solana Devnet, pide airdrop y la guarda en .env.local.
 *
 *   npm run treasury:generate            # crea wallet nueva + airdrop 2 SOL
 *   npm run treasury:generate -- --sol 1 # monto de airdrop
 */
import { Connection, Keypair, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import devnet from "../lib/devnet.json" with { type: "json" };

const args = process.argv.slice(2);
const solArg = args.indexOf("--sol");
const amount = solArg !== -1 ? Number(args[solArg + 1]) : 2;
const rpc = process.env.SOLANA_RPC_URL || process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";
if (args.includes("--print")) throw new Error("No se permite imprimir el secreto de la tesorería");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function airdrop(connection, pubkey, sol) {
  const attempts = [sol, 1, 0.5].filter((v, i, a) => v > 0 && a.indexOf(v) === i && v <= sol);
  for (const amt of attempts) {
    for (let i = 0; i < 3; i++) {
      try {
        process.stdout.write(`  · Airdrop ${amt} SOL (intento ${i + 1})… `);
        const sig = await connection.requestAirdrop(pubkey, Math.round(amt * LAMPORTS_PER_SOL));
        const bh = await connection.getLatestBlockhash();
        await connection.confirmTransaction({ signature: sig, ...bh }, "confirmed");
        console.log("ok");
        return amt;
      } catch (e) {
        const msg = String(e?.message ?? e);
        if (/410|faucet is closed/i.test(msg)) {
          console.log("el faucet RPC de este cluster está cerrado");
          return 0;
        }
        console.log("falló");
        await sleep(2500 * (i + 1));
      }
    }
  }
  return 0;
}

function writeEnvLocal(secret) {
  const file = resolve(process.cwd(), ".env.local");
  const line = `SOLANA_TREASURY_SECRET_KEY=${secret}`;
  const exists = existsSync(file);
  if (exists) chmodSync(file, 0o600);
  let content = exists ? readFileSync(file, "utf8") : "";
  if (/^SOLANA_TREASURY_SECRET_KEY=/m.test(content)) {
    content = content.replace(/^SOLANA_TREASURY_SECRET_KEY=.*$/m, line);
  } else {
    content = `${content}${content && !content.endsWith("\n") ? "\n" : ""}${line}\n`;
  }
  writeFileSync(file, content, { mode: 0o600 });
  return file;
}

const connection = new Connection(rpc, "confirmed");
const genesis = await connection.getGenesisHash().catch(() => null);
if (genesis !== devnet.genesisHash) throw new Error("No se pudo verificar que el RPC apunte a Solana Devnet");
const kp = Keypair.generate();
const secret = JSON.stringify(Array.from(kp.secretKey));

console.log("\n🌱 EcoPulse · Treasury Wallet (Solana Devnet)");
console.log(`  Address: ${kp.publicKey.toBase58()}\n`);

const got = await airdrop(connection, kp.publicKey, amount);
const balance = await connection.getBalance(kp.publicKey).catch(() => null);
console.log(`\n  Saldo:   ${balance === null ? "no disponible" : `${balance / LAMPORTS_PER_SOL} SOL`}`);
if (!got) {
  console.log(`  ⚠ No se pudo fondear por RPC. Cargá SOL de Devnet en https://faucet.solana.com`);
  console.log(`    (o con la CLI: solana airdrop 2 ${kp.publicKey.toBase58()} --url devnet)`);
}

const file = writeEnvLocal(secret);
console.log(`\n  ✔ SOLANA_TREASURY_SECRET_KEY guardada en ${file}`);
console.log(`  Explorer: https://explorer.solana.com/address/${kp.publicKey.toBase58()}?cluster=devnet\n`);
