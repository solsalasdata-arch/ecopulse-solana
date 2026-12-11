"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import bs58 from "bs58";
import { anchorMemo } from "../anchor-memo";
import type { EcoReport, NewReportInput } from "../types";
import { challengeMessage, type SignMessage, type WalletAction, type WalletChallenge } from "../wallet-proof";

export type AnchorState = { status: "idle" | "pending" | "done" | "error"; message?: string };

interface ReportsState {
  reports: EcoReport[];
  backend: "supabase" | "memory" | null;
  loading: boolean;
  stale: boolean;
  updatedAt: number | null;
  treasury: { configured: boolean; funded: boolean; address: string | null } | null;
  anchorStates: Record<string, AnchorState>;
  refresh: () => Promise<void>;
  submit: (input: NewReportInput, signMessage: SignMessage) => Promise<EcoReport>;
  confirm: (id: string, wallet: string, signMessage: SignMessage) => Promise<EcoReport>;
  hasPendingAnchor: (id: string, wallet: string) => boolean;
  /** Treasury pays fee + reward when funded; otherwise `sendMemo` lets the reporter wallet anchor it (no reward). */
  anchor: (id: string, wallet: string, signMessage: SignMessage, sendMemo?: (memo: string, sent: (signature: string) => void) => Promise<string>) => Promise<EcoReport>;
}

const Ctx = createContext<ReportsState | null>(null);

function pendingAnchorKey(id: string, wallet: string) {
  return `ecopulse:pending-anchor:${wallet}:${id}`;
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers || {}) } });
  const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
  if (!res.ok || data.ok === false) throw new Error(data.error || `HTTP ${res.status}`);
  return data as T;
}

async function walletProof(action: WalletAction, reportId: string | null, address: string, signMessage: SignMessage) {
  const { challenge } = await api<{ challenge: WalletChallenge }>("/api/wallet/challenge", {
    method: "POST",
    body: JSON.stringify({ action, reportId, walletAddress: address }),
  });
  if (challenge.origin !== window.location.origin || challenge.action !== action || challenge.reportId !== reportId || challenge.address !== address) {
    throw new Error("El desafío no coincide con esta operación");
  }
  const signature = await signMessage(new TextEncoder().encode(challengeMessage(challenge)), address);
  return { nonce: challenge.nonce, signature: bs58.encode(signature) };
}

export function ReportsProvider({ children }: { children: ReactNode }) {
  const [reports, setReports] = useState<EcoReport[]>([]);
  const [backend, setBackend] = useState<ReportsState["backend"]>(null);
  const [loading, setLoading] = useState(true);
  const [stale, setStale] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [treasury, setTreasury] = useState<ReportsState["treasury"]>(null);
  const [anchorStates, setAnchorStates] = useState<Record<string, AnchorState>>({});

  const reportsRef = useRef<EcoReport[]>([]);
  const selfSignatures = useRef(new Map<string, string>());
  const anchoring = useRef(new Set<string>());
  reportsRef.current = reports;

  const upsert = useCallback((r: EcoReport) => {
    reportsRef.current = [r, ...reportsRef.current.filter((p) => p.id !== r.id)];
    setReports((prev) => {
      const i = prev.findIndex((p) => p.id === r.id);
      if (i === -1) return [r, ...prev];
      const next = prev.slice();
      next[i] = r;
      return next;
    });
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ reports: EcoReport[]; backend: "supabase" | "memory" }>("/api/reports", { cache: "no-store" });
      setReports(data.reports);
      setBackend(data.backend);
      setUpdatedAt(Date.now());
      setStale(false);
    } catch (error) {
      setStale(true);
      throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshTreasury = useCallback(() => {
    return api<{ configured: boolean; funded: boolean; treasury: string | null }>("/api/solana/anchor")
      .then((d) => setTreasury({ configured: d.configured, funded: d.funded, address: d.treasury }))
      .catch(() => setTreasury(null));
  }, []);

  useEffect(() => {
    refresh().catch(() => undefined);
    void refreshTreasury();
    const reconnect = () => void refresh().catch(() => undefined);
    const offline = () => setStale(true);
    window.addEventListener("online", reconnect);
    window.addEventListener("offline", offline);
    const id = setInterval(() => {
      void refresh().catch(() => undefined);
      void refreshTreasury();
    }, 30_000);
    return () => {
      clearInterval(id);
      window.removeEventListener("online", reconnect);
      window.removeEventListener("offline", offline);
    };
  }, [refresh, refreshTreasury]);

  const pendingSignature = useCallback((id: string, wallet: string) => {
    const key = pendingAnchorKey(id, wallet);
    const sent = selfSignatures.current.get(key);
    if (sent) return sent;
    try { return localStorage.getItem(key) ?? undefined; } catch { return undefined; }
  }, []);

  const hasPendingAnchor = useCallback((id: string, wallet: string) => !!pendingSignature(id, wallet), [pendingSignature]);

  const anchor = useCallback(
    async (id: string, wallet: string, signMessage: SignMessage, sendMemo?: (memo: string, sent: (signature: string) => void) => Promise<string>) => {
      const key = pendingAnchorKey(id, wallet);
      if (anchoring.current.has(key)) throw new Error("Anclaje en curso");
      anchoring.current.add(key);
      setAnchorStates((s) => ({ ...s, [id]: { status: "pending" } }));
      try {
        let signature = pendingSignature(id, wallet);
        const r = reportsRef.current.find((x) => x.id === id);
        if (!signature && sendMemo && r &&
            !(await api<{ reserved: boolean }>(`/api/solana/anchor?reportId=${encodeURIComponent(id)}`)).reserved) {
          signature = await sendMemo(JSON.stringify(anchorMemo(r)), (sent) => {
            selfSignatures.current.set(key, sent);
            try { localStorage.setItem(key, sent); } catch { /* storage unavailable */ }
          });
        }
        const body = signature
          ? { reportId: id, signature }
          : { reportId: id, proof: await walletProof("report:anchor", id, wallet, signMessage) };
        const data = await api<{ report: EcoReport }>("/api/solana/anchor", { method: "POST", body: JSON.stringify(body) });
        selfSignatures.current.delete(key);
        try { localStorage.removeItem(key); } catch { /* storage unavailable */ }
        upsert(data.report);
        setAnchorStates((s) => ({ ...s, [id]: { status: "done" } }));
        return data.report;
      } catch (e) {
        const message = e instanceof Error ? e.message : "Error";
        setAnchorStates((s) => ({ ...s, [id]: { status: "error", message } }));
        void refreshTreasury();
        throw e;
      } finally {
        anchoring.current.delete(key);
      }
    },
    [pendingSignature, refreshTreasury, upsert],
  );

  const submit = useCallback(
    async (input: NewReportInput, signMessage: SignMessage) => {
      const proof = await walletProof("report:create", null, input.walletAddress, signMessage);
      const data = await api<{ report: EcoReport; backend: "supabase" | "memory" }>("/api/reports", {
        method: "POST",
        body: JSON.stringify({ ...input, proof }),
      });
      upsert(data.report);
      setBackend(data.backend);
      return data.report;
    },
    [upsert],
  );

  const confirm = useCallback(
    async (id: string, wallet: string, signMessage: SignMessage) => {
      const proof = await walletProof("report:confirm", id, wallet, signMessage);
      const data = await api<{ report: EcoReport }>(`/api/reports/${encodeURIComponent(id)}/confirm`, {
        method: "POST",
        body: JSON.stringify({ walletAddress: wallet, proof }),
      });
      upsert(data.report);
      return data.report;
    },
    [upsert],
  );

  const value = useMemo(
    () => ({ reports, backend, loading, stale, updatedAt, treasury, anchorStates, refresh, submit, confirm, hasPendingAnchor, anchor }),
    [reports, backend, loading, stale, updatedAt, treasury, anchorStates, refresh, submit, confirm, hasPendingAnchor, anchor],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useReports() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useReports fuera de ReportsProvider");
  return v;
}
