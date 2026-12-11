"use client";

import { Buffer } from "buffer";
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import bs58 from "bs58";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import nacl from "tweetnacl";
import type { SubmittedSelfAnchor } from "../anchor-memo";
import { MEMO_PROGRAM_ID, SOLANA_RPC_URL } from "../config";
import devnet from "../devnet.json";
import type { SignMessage } from "../wallet-proof";

export type WalletMode = "demo" | "phantom" | "solflare";

interface InjectedProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  publicKey?: { toString(): string } | null;
  connect(opts?: { onlyIfTrusted?: boolean }): Promise<{ publicKey?: { toString(): string } } | boolean | void>;
  disconnect(): Promise<void>;
  signMessage?(message: Uint8Array, display?: "utf8"): Promise<Uint8Array | { signature: Uint8Array }>;
  signAndSendTransaction?(tx: Transaction): Promise<{ signature: string } | string>;
  signTransaction?(tx: Transaction): Promise<Transaction>;
}

declare global {
  interface Window {
    phantom?: { solana?: InjectedProvider };
    solana?: InjectedProvider;
    solflare?: InjectedProvider;
  }
}

const DEMO_KEY = "ecopulse.demoWallet.v1";
const MODE_KEY = "ecopulse.walletMode.v1";

interface WalletState {
  mode: WalletMode | null;
  address: string | null;
  balance: number | null;
  connecting: boolean;
  error: string | null;
  connectDemo: () => string;
  connectInjected: (which: "phantom" | "solflare") => Promise<void>;
  disconnect: () => Promise<void>;
  resetDemo: () => void;
  refreshBalance: () => Promise<void>;
  requestAirdrop: () => Promise<string>;
  signMessage: SignMessage;
  /** Signs and sends an SPL Memo paid by the connected wallet. */
  sendMemo: (memo: string, remember: (anchor: SubmittedSelfAnchor) => void) => Promise<void>;
  hasInjected: { phantom: boolean; solflare: boolean };
}

const Ctx = createContext<WalletState | null>(null);

function getProvider(which: "phantom" | "solflare"): InjectedProvider | null {
  if (typeof window === "undefined") return null;
  if (which === "phantom") {
    const p = window.phantom?.solana ?? window.solana;
    return p?.isPhantom ? p : null;
  }
  return window.solflare?.isSolflare ? window.solflare : null;
}

function loadOrCreateDemo(): Keypair {
  const raw = localStorage.getItem(DEMO_KEY);
  if (raw) {
    try {
      return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw) as number[]));
    } catch {
      /* regenerate */
    }
  }
  const kp = Keypair.generate();
  localStorage.setItem(DEMO_KEY, JSON.stringify(Array.from(kp.secretKey)));
  return kp;
}

function extractKey(res: unknown, provider: InjectedProvider): string | null {
  const fromRes = (res as { publicKey?: { toString(): string } } | undefined)?.publicKey;
  return (fromRes ?? provider.publicKey)?.toString() ?? null;
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<WalletMode | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasInjected, setHasInjected] = useState({ phantom: false, solflare: false });
  const connection = useRef<Connection | null>(null);

  const conn = useCallback(() => (connection.current ??= new Connection(SOLANA_RPC_URL, "confirmed")), []);

  const setConnected = useCallback((m: WalletMode, addr: string) => {
    setMode(m);
    setAddress(addr);
    setError(null);
    localStorage.setItem(MODE_KEY, m);
  }, []);

  const connectDemo = useCallback(() => {
    const addr = loadOrCreateDemo().publicKey.toBase58();
    setConnected("demo", addr);
    return addr;
  }, [setConnected]);

  const connectInjected = useCallback(
    async (which: "phantom" | "solflare", silent = false) => {
      const provider = getProvider(which);
      if (!provider) {
        if (silent) return;
        const target = encodeURIComponent(window.location.href);
        const ref = encodeURIComponent(window.location.origin);
        const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
        if (isMobile) {
          window.location.href =
            which === "phantom"
              ? `https://phantom.app/ul/browse/${target}?ref=${ref}`
              : `https://solflare.com/ul/v1/browse/${target}?ref=${ref}`;
        } else {
          setError(`${which === "phantom" ? "Phantom" : "Solflare"} no está instalada. Usá la Demo Wallet.`);
        }
        return;
      }
      setConnecting(true);
      try {
        const res = await provider.connect(silent ? { onlyIfTrusted: true } : undefined);
        const key = extractKey(res, provider);
        if (!key) throw new Error("La wallet no devolvió una clave pública");
        new PublicKey(key);
        setConnected(which, key);
      } catch (e) {
        if (!silent) setError(e instanceof Error ? e.message : "Conexión rechazada");
      } finally {
        setConnecting(false);
      }
    },
    [setConnected],
  );

  const disconnect = useCallback(async () => {
    if (mode === "phantom" || mode === "solflare") {
      await getProvider(mode)?.disconnect().catch(() => undefined);
    }
    localStorage.removeItem(MODE_KEY);
    setMode(null);
    setAddress(null);
    setBalance(null);
  }, [mode]);

  const resetDemo = useCallback(() => {
    localStorage.removeItem(DEMO_KEY);
    setBalance(null);
    connectDemo();
  }, [connectDemo]);

  const refreshBalance = useCallback(async () => {
    if (!address) return;
    try {
      const lamports = await conn().getBalance(new PublicKey(address), "confirmed");
      setBalance(lamports / LAMPORTS_PER_SOL);
    } catch {
      setBalance(null);
    }
  }, [address, conn]);

  const requestAirdrop = useCallback(async () => {
    if (!address) throw new Error("Sin wallet");
    const c = conn();
    const sig = await c.requestAirdrop(new PublicKey(address), LAMPORTS_PER_SOL);
    const bh = await c.getLatestBlockhash();
    await c.confirmTransaction({ signature: sig, ...bh }, "confirmed");
    await refreshBalance();
    return sig;
  }, [address, conn, refreshBalance]);

  const signMessage = useCallback<SignMessage>(async (message, signer) => {
    if (mode === "phantom" || mode === "solflare") {
      const provider = getProvider(mode);
      if (provider?.publicKey?.toString() !== signer || !provider.signMessage) {
        throw new Error("La wallet conectada no puede firmar este mensaje");
      }
      const result = await provider.signMessage(message, "utf8");
      return result instanceof Uint8Array ? result : result.signature;
    }
    const demo = loadOrCreateDemo();
    if (demo.publicKey.toBase58() !== signer) throw new Error("La wallet cambió");
    return nacl.sign.detached(message, demo.secretKey);
  }, [mode]);

  const sendMemo = useCallback(
    async (memo: string, remember: (anchor: SubmittedSelfAnchor) => void) => {
      if (!address || !mode) throw new Error("Conectá una wallet");
      const c = conn();
      if (await c.getGenesisHash() !== devnet.genesisHash) throw new Error("El RPC de Solana debe apuntar a Devnet");
      const payer = new PublicKey(address);
      const bh = await c.getLatestBlockhash("confirmed");
      const tx = new Transaction({ feePayer: payer, ...bh }).add(
        new TransactionInstruction({
          programId: new PublicKey(MEMO_PROGRAM_ID),
          keys: [{ pubkey: payer, isSigner: true, isWritable: false }],
          data: Buffer.from(memo, "utf8"),
        }),
      );
      const broadcast = async (signed: Transaction) => {
        const bytes = signed.serialize();
        if (!signed.signature) throw new Error("La wallet no firmó el anclaje");
        remember({
          signature: bs58.encode(signed.signature),
          lastValidBlockHeight: signed.recentBlockhash === bh.blockhash ? bh.lastValidBlockHeight : undefined,
        });
        await c.sendRawTransaction(bytes);
      };
      if (mode === "demo") {
        tx.sign(loadOrCreateDemo());
        await broadcast(tx);
      } else {
        const provider = getProvider(mode);
        if (!provider) throw new Error("Wallet no disponible");
        if (provider.signTransaction) {
          await broadcast(await provider.signTransaction(tx));
        } else if (provider.signAndSendTransaction) {
          const res = await provider.signAndSendTransaction(tx);
          remember({ signature: typeof res === "string" ? res : res.signature });
        } else throw new Error("La wallet no permite firmar transacciones");
      }
      refreshBalance().catch(() => undefined);
    },
    [address, mode, conn, refreshBalance],
  );

  useEffect(() => {
    const detect = () => setHasInjected({ phantom: !!getProvider("phantom"), solflare: !!getProvider("solflare") });
    detect();
    const t = setTimeout(detect, 800);
    const saved = localStorage.getItem(MODE_KEY) as WalletMode | null;
    if (saved === "demo") connectDemo();
    else if (saved === "phantom" || saved === "solflare") setTimeout(() => connectInjected(saved, true), 500);
    return () => clearTimeout(t);
  }, [connectDemo, connectInjected]);

  useEffect(() => {
    if (!address) return;
    refreshBalance();
    const id = setInterval(refreshBalance, 20_000);
    return () => clearInterval(id);
  }, [address, refreshBalance]);

  const value = useMemo<WalletState>(
    () => ({
      mode,
      address,
      balance,
      connecting,
      error,
      connectDemo,
      connectInjected: (w) => connectInjected(w),
      disconnect,
      resetDemo,
      refreshBalance,
      requestAirdrop,
      signMessage,
      sendMemo,
      hasInjected,
    }),
    [mode, address, balance, connecting, error, connectDemo, connectInjected, disconnect, resetDemo, refreshBalance, requestAirdrop, signMessage, sendMemo, hasInjected],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWallet() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWallet fuera de WalletProvider");
  return v;
}
