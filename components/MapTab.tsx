"use client";

import { LangToggle, useLang } from "@/components/landing/i18n";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Layers, Map as MapIcon, Satellite } from "lucide-react";
import { CATEGORIES, CATEGORY_KEYS } from "@/lib/categories";
import { BASEMAPS, type BasemapKey } from "@/lib/tiles";
import { useReports } from "@/lib/client/reports";
import type { Category } from "@/lib/types";
import { ReportSheet } from "./ReportSheet";
import { LoadMoreReports } from "./LoadMoreReports";
import { DevnetBadge } from "./ui";
import { WalletChip } from "./WalletChip";

const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => <MapLoading />,
});

function MapLoading() {
  const { t } = useLang();
  return <div className="grid h-full w-full place-items-center bg-app text-sm text-zinc-500">{t.app.loadingMap}</div>;
}

export function MapTab({ focusId, onFocusHandled, active }: { focusId: string | null; onFocusHandled: () => void; active: boolean }) {
  const { reports, backend, stale, updatedAt } = useReports();
  const { t, lang } = useLang();
  const [basemap, setBasemap] = useState<BasemapKey>("dark");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Set<Category>>(new Set(CATEGORY_KEYS));
  const [focus, setFocus] = useState<{ lat: number; lng: number; key: string } | null>(null);

  const visible = useMemo(() => reports.filter((r) => filter.has(r.category)), [reports, filter]);
  const selected = reports.find((r) => r.id === selectedId) ?? null;

  const select = useCallback(
    (id: string | null) => {
      setSelectedId(id);
      const r = id ? reports.find((x) => x.id === id) : null;
      if (r) setFocus({ lat: r.lat, lng: r.lng, key: `${r.id}-${Date.now()}` });
    },
    [reports],
  );

  useEffect(() => {
    if (!focusId) return;
    const r = reports.find((x) => x.id === focusId);
    if (r) {
      setFilter((f) => new Set(f).add(r.category));
      select(focusId);
      onFocusHandled();
    }
  }, [focusId, reports, select, onFocusHandled]);

  const toggle = (c: Category) =>
    setFilter((prev) => {
      const next = new Set(prev);
      if (next.has(c) && next.size > 1) next.delete(c);
      else next.add(c);
      return next;
    });

  return (
    <div className="relative h-full w-full">
      <MapView reports={visible} selectedId={selectedId} onSelect={select} focus={focus} active={active} basemap={basemap} />

      <div className="pt-safe pointer-events-none absolute inset-x-0 top-0 z-[500] bg-gradient-to-b from-[#05070a]/90 via-[#05070a]/40 to-transparent px-3 pb-6">
        <div className="glass-dark pointer-events-auto flex items-center justify-between gap-2 rounded-2xl px-3 py-2 shadow-[0_10px_30px_rgba(0,0,0,0.45)]">
          <div>
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </span>
              <span className="font-display text-lg font-bold tracking-tight text-white">
                Eco<span className="text-emerald-400">Pulse</span>
              </span>
              <LangToggle className="ml-1" />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <DevnetBadge />
              <span className="text-[10px] uppercase tracking-[0.16em] text-zinc-400">
                {t.app.events(visible.length)}{backend ? ` · ${backend === "supabase" ? t.app.supabase : t.app.localDemo}` : ""}
              </span>
            </div>
          </div>
          <WalletChip />
        </div>
        {stale && (
          <p role="status" className="mt-2 rounded-lg bg-slate-950/90 p-2 text-xs text-amber-200">
            {lang === "es" ? "No se pudo actualizar." : "Could not refresh."}{" "}
            {updatedAt !== null && (lang === "es" ? "Última actualización: " : "Last updated: ")}
            {updatedAt !== null && new Date(updatedAt).toLocaleTimeString(lang)}
          </p>
        )}
        <div className="no-scrollbar pointer-events-auto mt-3 flex gap-2 overflow-x-auto">
          {CATEGORY_KEYS.map((c) => {
            const on = filter.has(c);
            const meta = CATEGORIES[c];
            const count = reports.filter((r) => r.category === c).length;
            return (
              <button
                key={c}
                type="button"
                onClick={() => toggle(c)}
                aria-pressed={on}
                className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium backdrop-blur-md transition duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] active:scale-95 ${
                  on ? "border-white/15 bg-white/[0.08] text-white" : "border-white/[0.06] bg-[#05070a]/60 text-zinc-500"
                }`}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: on ? meta.color : "#334155" }} />
                {t.catShort[c]}
                <span className="text-zinc-500">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="absolute right-3 top-[11.25rem] z-[500] flex flex-col overflow-hidden rounded-2xl glass-dark shadow-[0_10px_30px_rgba(0,0,0,0.45)]">
        <span className="flex items-center justify-center border-b border-white/[0.06] py-1 text-zinc-500" title={t.app.baseLayer}>
          <Layers className="h-3.5 w-3.5" aria-hidden />
        </span>
        {(Object.keys(BASEMAPS) as BasemapKey[]).map((k) => {
          const Icon = k === "dark" ? MapIcon : Satellite;
          const on = basemap === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setBasemap(k)}
              aria-pressed={on}
              title={t.app.basemap[k]}
              className={`flex flex-col items-center gap-0.5 px-2.5 py-1.5 text-[9px] font-semibold uppercase tracking-wide transition ${
                on ? "bg-emerald-400/15 text-emerald-300" : "text-zinc-400 hover:text-slate-200"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {t.app.basemap[k]}
            </button>
          );
        })}
      </div>

      {!selected && <LoadMoreReports className="absolute bottom-4 left-3 z-[500]" />}
      {selected && <ReportSheet report={selected} onClose={() => setSelectedId(null)} />}
    </div>
  );
}
