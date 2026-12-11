"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import bs58 from "bs58";
import type { EcoReport, NewReportInput } from "../types";
import { challengeMessage, type SignMessage, type WalletAction, type WalletChallenge } from "../wallet-proof";
import { getRealtimeClient } from "./realtime";

export type AnchorState = { status: "idle" | "pending" | "done" | "error"; message?: string };

interface ReportsState {
  reports: EcoReport[];
  backend: "supabase" | "memory" | null;
  loading: boolean;
  live: boolean;
  lastLiveId: string | null;
  treasury: { configured: boolean; funded: boolean; address: string | null } | null;
  anchorStates: Record<string, AnchorState>;
  refresh: () => Promise<void>;
  submit: (input: NewReportInput, signMessage: SignMessage) => Promise<EcoReport>;
  confirm: (id: string, wallet: string, signMessage: SignMessage) => Promise<EcoReport>;
  /** Treasury pays fee + reward when funded; otherwise `sendMemo` lets the reporter wallet anchor it (no reward). */
  anchor: (id: string, wallet: string, signMessage: SignMessage, sendMemo?: (memo: string) => Promise<string>) => Promise<EcoReport>;
}

const Ctx = createContext<ReportsState | null>(null);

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
  const [treasury, setTreasury] = useState<ReportsState["treasury"]>(null);
  const [anchorStates, setAnchorStates] = useState<Record<string, AnchorState>>({});
  const [live, setLive] = useState(false);
  const [lastLiveId, setLastLiveId] = useState<string | null>(null);

  const reportsRef = useRef<EcoReport[]>([]);
  const selfSignatures = useRef(new Map<string, string>());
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
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh().catch(() => undefined);
    api<{ configured: boolean; funded: boolean; treasury: string | null }>("/api/solana/anchor")
      .then((d) => setTreasury({ configured: d.configured, funded: d.funded, address: d.treasury }))
      .catch(() => setTreasury({ configured: false, funded: false, address: null }));
    const id = setInterval(() => refresh().catch(() => undefined), 30_000);
    return () => clearInterval(id);
  }, [refresh]);

  useEffect(() => {
    const sb = getRealtimeClient();
    if (!sb) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const channel = sb
      .channel("ecopulse-reports")
      .on("postgres_changes", { event: "*", schema: "public", table: "reports" }, (payload) => {
        if (payload.eventType === "INSERT") {
          const id = (payload.new as { id?: string }).id;
          if (id) setLastLiveId(id);
        }
        clearTimeout(timer);
        timer = setTimeout(() => refresh().catch(() => undefined), 400);
      })
      .subscribe((status) => setLive(status === "SUBSCRIBED"));
    return () => {
      clearTimeout(timer);
      sb.removeChannel(channel);
    };
  }, [refresh]);

  const anchor = useCallback(
    async (id: string, wallet: string, signMessage: SignMessage, sendMemo?: (memo: string) => Promise<string>) => {
      setAnchorStates((s) => ({ ...s, [id]: { status: "pending" } }));
      try {
        let signature = selfSignatures.current.get(id);
        const r = reportsRef.current.find((x) => x.id === id);
        if (!signature && sendMemo && r &&
            !(await api<{ reserved: boolean }>(`/api/solana/anchor?reportId=${encodeURIComponent(id)}`)).reserved) {
          const memo = JSON.stringify({ app: "EcoPulse", id: r.id, cat: r.category, sha256: r.sha256, score: r.trustScore });
          signature = await sendMemo(memo);
          selfSignatures.current.set(id, signature);
        }
        const body = signature
          ? { reportId: id, signature }
          : { reportId: id, proof: await walletProof("report:anchor", id, wallet, signMessage) };
        const data = await api<{ report: EcoReport }>("/api/solana/anchor", { method: "POST", body: JSON.stringify(body) });
        selfSignatures.current.delete(id);
        upsert(data.report);
        setAnchorStates((s) => ({ ...s, [id]: { status: "done" } }));
        return data.report;
      } catch (e) {
        const message = e instanceof Error ? e.message : "Error";
        setAnchorStates((s) => ({ ...s, [id]: { status: "error", message } }));
        throw e;
      }
    },
    [upsert],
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
    () => ({ reports, backend, loading, live, lastLiveId, treasury, anchorStates, refresh, submit, confirm, anchor }),
    [reports, backend, loading, live, lastLiveId, treasury, anchorStates, refresh, submit, confirm, anchor],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useReports() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useReports fuera de ReportsProvider");
  return v;
}
