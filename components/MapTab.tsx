"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Layers, Map as MapIcon, Satellite } from "lucide-react";
import { CATEGORIES, CATEGORY_KEYS } from "@/lib/categories";
import { BASEMAPS, type BasemapKey } from "@/lib/tiles";
import { useReports } from "@/lib/client/reports";
import type { Category } from "@/lib/types";
import { ReportSheet } from "./ReportSheet";
import { DevnetBadge } from "./ui";
import { WalletChip } from "./WalletChip";

const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center bg-slate-950 text-sm text-slate-500">Cargando mapa…</div>
  ),
});

export function MapTab({ focusId, onFocusHandled, active }: { focusId: string | null; onFocusHandled: () => void; active: boolean }) {
  const { reports, backend, live } = useReports();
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

      <div className="pt-safe pointer-events-none absolute inset-x-0 top-0 z-[500] bg-gradient-to-b from-slate-950/95 via-slate-950/60 to-transparent px-3 pb-6">
        <div className="pointer-events-auto flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </span>
              <span className="text-lg font-black tracking-tight">
                Eco<span className="text-emerald-400">Pulse</span>
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <DevnetBadge />
              <span className="text-[10px] uppercase tracking-[0.16em] text-slate-400">
                {visible.length} eventos{backend ? ` · ${backend === "supabase" ? (live ? "Supabase realtime" : "Supabase") : "demo local"}` : ""}
              </span>
            </div>
          </div>
          <WalletChip />
        </div>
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
                className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium backdrop-blur transition ${
                  on ? "border-slate-600 bg-slate-900/90 text-slate-100" : "border-slate-800 bg-slate-950/70 text-slate-500"
                }`}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: on ? meta.color : "#334155" }} />
                {meta.short}
                <span className="text-slate-500">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="absolute right-3 top-[8.5rem] z-[500] flex flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900/90 shadow-lg backdrop-blur">
        <span className="flex items-center justify-center border-b border-slate-800 py-1 text-slate-500" title="Capa base">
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
              title={BASEMAPS[k].label}
              className={`flex flex-col items-center gap-0.5 px-2.5 py-1.5 text-[9px] font-semibold uppercase tracking-wide transition ${
                on ? "bg-emerald-400/15 text-emerald-300" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {BASEMAPS[k].label}
            </button>
          );
        })}
      </div>

      {selected && <ReportSheet report={selected} onClose={() => setSelectedId(null)} />}
    </div>
  );
}
