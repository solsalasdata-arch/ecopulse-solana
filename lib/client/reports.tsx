"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import bs58 from "bs58";
import { anchorMemo, type SubmittedSelfAnchor } from "../anchor-memo";
import type { EcoReport, NewReportInput } from "../types";
import { challengeMessage, type SignMessage, type WalletAction, type WalletChallenge } from "../wallet-proof";
import type { useWallet } from "./wallet";

type SendMemo = ReturnType<typeof useWallet>["sendMemo"];

export type AnchorState = { status: "idle" | "pending" | "done" | "error"; message?: string };

interface ReportsState {
  reports: EcoReport[];
  backend: "supabase" | "memory" | null;
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  stale: boolean;
  updatedAt: number | null;
  treasury: { configured: boolean; funded: boolean; address: string | null } | null;
  anchorStates: Record<string, AnchorState>;
  refresh: () => Promise<void>;
  submit: (input: NewReportInput, signMessage: SignMessage) => Promise<EcoReport>;
  confirm: (id: string, wallet: string, signMessage: SignMessage) => Promise<EcoReport>;
  remove: (id: string, wallet: string, signMessage: SignMessage) => Promise<void>;
  hasPendingAnchor: (id: string, wallet: string) => boolean;
  /** Treasury pays fee + reward when funded; otherwise `sendMemo` lets the reporter wallet anchor it (no reward). */
  anchor: (id: string, wallet: string, signMessage: SignMessage, sendMemo?: SendMemo) => Promise<EcoReport>;
}

const Ctx = createContext<ReportsState | null>(null);

type Page = { reports: EcoReport[]; backend: "supabase" | "memory"; nextCursor: string | null };

function fetchPage(cursor?: string) {
  return api<Page>(`/api/reports${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`, { cache: "no-store" });
}

function pendingAnchorKey(id: string, wallet: string) {
  return `ecopulse:pending-anchor:${wallet}:${id}`;
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers || {}) } });
  const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
  if (!res.ok || data.ok === false) throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { status: res.status, code: data.code });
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
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [treasury, setTreasury] = useState<ReportsState["treasury"]>(null);
  const [anchorStates, setAnchorStates] = useState<Record<string, AnchorState>>({});

  const reportsRef = useRef<EcoReport[]>([]);
  const selfSignatures = useRef(new Map<string, SubmittedSelfAnchor>());
  const anchoring = useRef(new Set<string>());
  const pages = useRef(1);
  const fetching = useRef(false);
  const revision = useRef(0);
  reportsRef.current = reports;

  const upsert = useCallback((r: EcoReport) => {
    revision.current++;
    reportsRef.current = [r, ...reportsRef.current.filter((p) => p.id !== r.id)];
    setReports((prev) => {
      const i = prev.findIndex((p) => p.id === r.id);
      if (i === -1) return [r, ...prev];
      const next = prev.slice();
      next[i] = { ...r, corroborations: r.corroborations ?? prev[i].corroborations };
      return next;
    });
  }, []);

  const refresh = useCallback(async () => {
    if (fetching.current) return;
    fetching.current = true;
    const version = revision.current;
    try {
      let data = await fetchPage();
      const loaded = [...data.reports];
      for (let i = 1; i < pages.current && data.nextCursor; i++) {
        data = await fetchPage(data.nextCursor);
        loaded.push(...data.reports);
      }
      if (version !== revision.current) return;
      setReports(loaded);
      setNextCursor(data.nextCursor);
      setBackend(data.backend);
      setUpdatedAt(Date.now());
      setStale(false);
    } catch (error) {
      setStale(true);
      throw error;
    } finally {
      fetching.current = false;
      setLoading(false);
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (!nextCursor || fetching.current) return;
    fetching.current = true;
    setLoadingMore(true);
    const version = revision.current;
    try {
      const data = await fetchPage(nextCursor);
      if (version !== revision.current) return;
      setReports((previous) => {
        const seen = new Set(previous.map((report) => report.id));
        return [...previous, ...data.reports.filter((report) => !seen.has(report.id))];
      });
      setNextCursor(data.nextCursor);
      pages.current++;
    } finally {
      fetching.current = false;
      setLoadingMore(false);
    }
  }, [nextCursor]);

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
    try {
      const stored = localStorage.getItem(key);
      if (!stored) return undefined;
      if (/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(stored)) return { signature: stored };
      const parsed: SubmittedSelfAnchor = JSON.parse(stored);
      if (typeof parsed?.signature === "string") return parsed;
    } catch { return undefined; }
  }, []);

  const hasPendingAnchor = useCallback((id: string, wallet: string) => !!pendingSignature(id, wallet), [pendingSignature]);

  const anchor = useCallback(
    async (id: string, wallet: string, signMessage: SignMessage, sendMemo?: SendMemo) => {
      const key = pendingAnchorKey(id, wallet);
      if (anchoring.current.has(key)) throw new Error("Anclaje en curso");
      anchoring.current.add(key);
      setAnchorStates((s) => ({ ...s, [id]: { status: "pending" } }));
      const clearPending = () => {
        selfSignatures.current.delete(key);
        try { localStorage.removeItem(key); } catch { /* storage unavailable */ }
      };
      try {
        let submitted = pendingSignature(id, wallet);
        const r = reportsRef.current.find((x) => x.id === id);
        if (!submitted && sendMemo && r &&
            !(await api<{ reserved: boolean }>(`/api/solana/anchor?reportId=${encodeURIComponent(id)}`)).reserved) {
          await sendMemo(JSON.stringify(anchorMemo(r)), (sent) => {
            if (!sent) return clearPending();
            selfSignatures.current.set(key, sent);
            try { localStorage.setItem(key, JSON.stringify(sent)); } catch { /* storage unavailable */ }
          });
          submitted = pendingSignature(id, wallet);
          if (!submitted) throw new Error("No se recibió la firma del anclaje");
        }
        const body = submitted
          ? { reportId: id, ...submitted }
          : { reportId: id, proof: await walletProof("report:anchor", id, wallet, signMessage) };
        const data = await api<{ report: EcoReport }>("/api/solana/anchor", { method: "POST", body: JSON.stringify(body) });
        clearPending();
        upsert(data.report);
        setAnchorStates((s) => ({ ...s, [id]: { status: "done" } }));
        return data.report;
      } catch (e) {
        if (e instanceof Error && "status" in e && e.status === 410 && "code" in e && e.code === "SELF_ANCHOR_EXPIRED") clearPending();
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

  const remove = useCallback(async (id: string, wallet: string, signMessage: SignMessage) => {
    const proof = await walletProof("report:delete", id, wallet, signMessage);
    await api(`/api/reports/${encodeURIComponent(id)}`, {
      method: "DELETE",
      body: JSON.stringify({ walletAddress: wallet, proof }),
    });
    revision.current++;
    setReports((previous) => previous.filter((report) => report.id !== id));
  }, []);

  const value = useMemo(
    () => ({ reports, backend, loading, loadingMore, hasMore: nextCursor !== null, loadMore, stale, updatedAt, treasury, anchorStates, refresh, submit, confirm, remove, hasPendingAnchor, anchor }),
    [reports, backend, loading, loadingMore, nextCursor, loadMore, stale, updatedAt, treasury, anchorStates, refresh, submit, confirm, remove, hasPendingAnchor, anchor],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useReports() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useReports fuera de ReportsProvider");
  return v;
}
