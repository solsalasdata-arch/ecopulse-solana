"use client";

import { motion } from "framer-motion";
import { CATEGORIES, CATEGORY_KEYS, SEVERITY_KEYS } from "@/lib/categories";
import type { EcoReport, Severity } from "@/lib/types";
import { useLang } from "./i18n";

const SEVERITY_HEX: Record<Severity, string> = { low: "#34d399", medium: "#fbbf24", high: "#f97316", critical: "#f43f5e" };
const view = { once: true, margin: "-40px" } as const;

export function CategoryDonut({ reports }: { reports: EcoReport[] }) {
  const { t } = useLang();
  const total = Math.max(1, reports.length);
  const C = 2 * Math.PI * 40;
  let acc = 0;
  const segs = CATEGORY_KEYS.map((k) => {
    const n = reports.filter((r) => r.category === k).length;
    const len = (n / total) * C;
    const seg = { k, n, len, offset: acc };
    acc += len;
    return seg;
  });

  return (
    <div className="flex items-center gap-6">
      <svg viewBox="0 0 100 100" className="h-36 w-36 shrink-0 -rotate-90">
        <circle cx="50" cy="50" r="40" fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="12" />
        {segs.map((s, i) => (
          <motion.circle
            key={s.k}
            cx="50"
            cy="50"
            r="40"
            fill="none"
            stroke={CATEGORIES[s.k].color}
            strokeWidth="12"
            strokeDashoffset={-s.offset}
            initial={{ strokeDasharray: `0 ${C}` }}
            whileInView={{ strokeDasharray: `${Math.max(0, s.len - 1.5)} ${C}` }}
            viewport={view}
            transition={{ duration: 1, delay: 0.2 + i * 0.2, ease: "easeOut" }}
          >
            <title>{t.data.catTip(s.n, t.catShort[s.k])}</title>
          </motion.circle>
        ))}
      </svg>
      <ul className="space-y-2 text-sm">
        {segs.map((s) => {
          const Icon = CATEGORIES[s.k].icon;
          return (
            <li key={s.k} className="flex items-center gap-2" title={t.data.catTip(s.n, t.cat[s.k])}>
              <Icon className="h-4 w-4" style={{ color: CATEGORIES[s.k].color }} aria-hidden />
              <span className="text-slate-300">{t.catShort[s.k]}</span>
              <span className="ml-auto pl-3 font-mono font-semibold tabular-nums text-white">{s.n}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function SeverityBars({ reports }: { reports: EcoReport[] }) {
  const { t } = useLang();
  const counts = SEVERITY_KEYS.map((k) => ({ k, n: reports.filter((r) => r.severity === k).length }));
  const max = Math.max(1, ...counts.map((c) => c.n));
  return (
    <div className="flex h-40 items-end gap-4">
      {counts.map((c, i) => (
        <div key={c.k} className="flex flex-1 flex-col items-center gap-2" title={t.data.sevTip(c.n, t.sev[c.k])}>
          <span className="font-mono text-sm font-semibold tabular-nums text-white">{c.n}</span>
          <div className="relative flex h-28 w-full items-end overflow-hidden rounded-xl bg-slate-800/50">
            <motion.div
              className="w-full rounded-xl"
              style={{ background: `linear-gradient(to top, ${SEVERITY_HEX[c.k]}33, ${SEVERITY_HEX[c.k]})` }}
              initial={{ height: 0 }}
              whileInView={{ height: `${(c.n / max) * 100}%` }}
              viewport={view}
              transition={{ duration: 0.9, delay: 0.15 * i, ease: [0.2, 0.8, 0.2, 1] }}
            />
          </div>
          <span className="text-[11px] uppercase tracking-wide text-slate-400">{t.sev[c.k]}</span>
        </div>
      ))}
    </div>
  );
}

export function TrustGauge({ value }: { value: number }) {
  const { t } = useLang();
  const C = Math.PI * 40;
  return (
    <div className="relative mx-auto w-48" title={`${t.data.gauge}: ${Math.round(value)}/100`}>
      <svg viewBox="0 0 100 56" className="w-full">
        <defs>
          <linearGradient id="trust" x1="0" x2="1">
            <stop offset="0%" stopColor="#f43f5e" />
            <stop offset="55%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#34d399" />
          </linearGradient>
        </defs>
        <path d="M10 50 A40 40 0 0 1 90 50" fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="9" strokeLinecap="round" />
        <motion.path
          d="M10 50 A40 40 0 0 1 90 50"
          fill="none"
          stroke="url(#trust)"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={C}
          initial={{ strokeDashoffset: C }}
          whileInView={{ strokeDashoffset: C * (1 - value / 100) }}
          viewport={view}
          transition={{ duration: 1.4, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <p className="font-mono text-4xl font-bold tabular-nums text-white">{Math.round(value)}</p>
        <p className="text-xs text-slate-400">{t.data.gauge}</p>
      </div>
    </div>
  );
}

export function ActivityArea({ reports }: { reports: EcoReport[] }) {
  const { t } = useLang();
  const BINS = 12;
  const now = Date.now();
  const times = reports.map((r) => new Date(r.createdAt).getTime()).filter(Number.isFinite);
  const start = Math.min(now - 3_600_000, ...times);
  const span = Math.max(1, now - start);
  const bins = Array.from({ length: BINS }, () => 0);
  times.forEach((t) => (bins[Math.min(BINS - 1, Math.floor(((t - start) / span) * BINS))] += 1));
  const cumulative = bins.reduce<number[]>((a, n) => [...a, (a.at(-1) ?? 0) + n], []);
  const max = Math.max(1, cumulative.at(-1) ?? 1);
  const pts = cumulative.map((v, i) => [(i / (BINS - 1)) * 100, 46 - (v / max) * 40] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`).join(" ");

  return (
    <svg viewBox="0 0 100 50" preserveAspectRatio="none" className="h-36 w-full">
      <title>{t.data.areaTip(reports.length)}</title>
      <defs>
        <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[12, 24, 36].map((y) => (
        <line key={y} x1="0" x2="100" y1={y} y2={y} stroke="rgba(148,163,184,0.1)" strokeWidth="0.3" />
      ))}
      <motion.path
        d={`${line} L100 50 L0 50 Z`}
        fill="url(#area)"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={view}
        transition={{ duration: 1, delay: 0.6 }}
      />
      <clipPath id="reveal">
        <motion.rect
          x="0"
          y="0"
          height="50"
          initial={{ width: 0 }}
          whileInView={{ width: 100 }}
          viewport={view}
          transition={{ duration: 1.6, ease: "easeInOut" }}
        />
      </clipPath>
      <path d={line} fill="none" stroke="#34d399" strokeWidth="1.2" clipPath="url(#reveal)" />
    </svg>
  );
}
