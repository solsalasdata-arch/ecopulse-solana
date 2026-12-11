"use client";

import { useReports } from "@/lib/client/reports";
import { useToast } from "@/lib/client/toast";
import { useLang } from "./landing/i18n";

export function LoadMoreReports({ className = "" }: { className?: string }) {
  const { hasMore, loadingMore, loadMore } = useReports();
  const { lang } = useLang();
  const toast = useToast();
  if (!hasMore) return null;
  return (
    <button type="button" disabled={loadingMore}
      className={`rounded-xl border border-white/10 bg-slate-950/90 px-3 py-2 text-xs text-slate-200 disabled:opacity-50 ${className}`}
      onClick={() => void loadMore().catch(() => toast(lang === "es" ? "No se pudieron cargar más reportes" : "Could not load more reports", "error"))}>
      {loadingMore ? (lang === "es" ? "Cargando…" : "Loading…") : (lang === "es" ? "Cargar más reportes" : "Load more reports")}
    </button>
  );
}
