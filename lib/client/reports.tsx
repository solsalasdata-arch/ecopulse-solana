"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { EcoReport, NewReportInput } from "../types";
import { getRealtimeClient } from "./realtime";

export type AnchorState = { status: "idle" | "pending" | "done" | "error"; message?: string };

interface ReportsState {
  reports: EcoReport[];
  backend: "supabase" | "memory" | null;
  loading: boolean;
  live: boolean;
  lastLiveId: string | null;
  treasury: { configured: boolean; address: string | null } | null;
  anchorStates: Record<string, AnchorState>;
  refresh: () => Promise<void>;
  submit: (input: NewReportInput) => Promise<EcoReport>;
  confirm: (id: string, wallet: string) => Promise<EcoReport>;
  anchor: (id: string) => Promise<EcoReport>;
}

const Ctx = createContext<ReportsState | null>(null);

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers || {}) } });
  const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
  if (!res.ok || data.ok === false) throw new Error(data.error || `HTTP ${res.status}`);
  return data as T;
}

export function ReportsProvider({ children }: { children: ReactNode }) {
  const [reports, setReports] = useState<EcoReport[]>([]);
  const [backend, setBackend] = useState<ReportsState["backend"]>(null);
  const [loading, setLoading] = useState(true);
  const [treasury, setTreasury] = useState<ReportsState["treasury"]>(null);
  const [anchorStates, setAnchorStates] = useState<Record<string, AnchorState>>({});
  const [live, setLive] = useState(false);
  const [lastLiveId, setLastLiveId] = useState<string | null>(null);

  const upsert = useCallback((r: EcoReport) => {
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
    api<{ configured: boolean; treasury: string | null }>("/api/solana/anchor")
      .then((d) => setTreasury({ configured: d.configured, address: d.treasury }))
      .catch(() => setTreasury({ configured: false, address: null }));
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
    async (id: string) => {
      setAnchorStates((s) => ({ ...s, [id]: { status: "pending" } }));
      try {
        const data = await api<{ report: EcoReport }>("/api/solana/anchor", { method: "POST", body: JSON.stringify({ reportId: id }) });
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
    async (input: NewReportInput) => {
      const data = await api<{ report: EcoReport; backend: "supabase" | "memory" }>("/api/reports", {
        method: "POST",
        body: JSON.stringify(input),
      });
      upsert(data.report);
      setBackend(data.backend);
      return data.report;
    },
    [upsert],
  );

  const confirm = useCallback(
    async (id: string, wallet: string) => {
      const data = await api<{ report: EcoReport }>(`/api/reports/${encodeURIComponent(id)}/confirm`, {
        method: "POST",
        body: JSON.stringify({ walletAddress: wallet }),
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
