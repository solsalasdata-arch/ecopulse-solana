"use client";

import { useLang } from "@/components/landing/i18n";
import { Bell, Camera, Map as MapIcon, Wallet } from "lucide-react";
import { isOperationalAlert } from "@/lib/alert-status";
import { useReports } from "@/lib/client/reports";

export type Tab = "map" | "report" | "alerts" | "impact";

const ICONS = { map: MapIcon, alerts: Bell, impact: Wallet } as const;

export function BottomNav({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  const { reports, backend, stale } = useReports();
  const { t } = useLang();
  const urgent = reports.filter((r) => r.severity === "critical" && isOperationalAlert(r, backend, stale)).length;

  const item = (key: Exclude<Tab, "report">, label: string, badge?: number) => {
    const Icon = ICONS[key];
    return (
    <button
      type="button"
      onClick={() => onChange(key)}
      aria-current={tab === key ? "page" : undefined}
      className={`relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition ${tab === key ? "text-emerald-400" : "text-zinc-400 hover:text-slate-200"}`}
    >
      <Icon className="h-6 w-6" strokeWidth={1.8} aria-hidden />
      {label}
      {!!badge && (
        <span className="absolute right-[calc(50%-20px)] top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
          {badge}
        </span>
      )}
    </button>
    );
  };

  return (
    <nav className="relative z-[1000] mx-3 mb-[max(env(safe-area-inset-bottom),0.6rem)] flex items-end rounded-[1.6rem] px-2 shadow-[0_12px_40px_rgba(0,0,0,0.55)] glass-dark">
      {item("map", t.app.nav.map)}
      <div className="flex flex-1 justify-center">
        <button
          type="button"
          onClick={() => onChange("report")}
          aria-current={tab === "report" ? "page" : undefined}
          aria-label={t.app.nav.reportAria}
          className={`-mt-7 flex flex-col items-center gap-1 text-[11px] font-semibold ${tab === "report" ? "text-emerald-300" : "text-slate-200"}`}
        >
          <span className="grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 text-slate-950 btn-glow ring-4 ring-[#05070a]">
            <Camera className="h-8 w-8" strokeWidth={2.2} aria-hidden />
          </span>
          {t.app.nav.report}
        </button>
      </div>
      {item("alerts", t.app.nav.alerts, urgent)}
      {item("impact", t.app.nav.impact)}
    </nav>
  );
}
