"use client";

import { useLang } from "@/components/landing/i18n";
import { CATEGORIES, SEVERITIES, trustTone } from "@/lib/categories";
import { ExternalLink } from "lucide-react";
import { TREASURY_PUBLIC_KEY, explorerAddressUrl } from "@/lib/config";
import type { Category, Severity } from "@/lib/types";

export function SeverityBadge({ severity }: { severity: Severity }) {
  const s = SEVERITIES[severity];
  const { t } = useLang();
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${s.badge}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {t.sev[severity]}
    </span>
  );
}

export function CategoryBadge({ category }: { category: Category }) {
  const c = CATEGORIES[category];
  const { t } = useLang();
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${c.bg} ${c.text} ${c.ring}`}>
      <c.icon className="h-3 w-3" aria-hidden />
      {t.cat[category]}
    </span>
  );
}

export function TrustScore({ score, compact = false }: { score: number; compact?: boolean }) {
  const { t } = useLang();
  const tone = trustTone(score);
  const label = score >= 80 ? t.app.trust.high : score >= 55 ? t.app.trust.medium : t.app.trust.low;
  if (compact) {
    return (
      <span className={`font-mono text-xs font-bold ${tone.text}`} title={t.app.trust.label}>
        {score}
        <span className="text-zinc-500">/100</span>
      </span>
    );
  }
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-xs uppercase tracking-wider text-zinc-400">{t.app.trust.label}</span>
        <span className={`text-xs font-medium ${tone.text}`}>{label}</span>
      </div>
      <div className="mt-1 flex items-center gap-3">
        <span className={`font-mono text-3xl font-bold ${tone.text}`}>{score}</span>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
          <div className={`h-full rounded-full ${tone.bar} transition-all duration-500`} style={{ width: `${score}%` }} />
        </div>
      </div>
    </div>
  );
}

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return <span className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} aria-hidden />;
}

export function SectionHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: React.ReactNode }) {
  return (
    <header className="pt-safe sticky top-0 z-10 flex items-end justify-between gap-3 border-b border-white/[0.06] bg-[#05070a]/75 px-4 pb-3 backdrop-blur-xl">
      <div>
        <h1 className="font-display text-xl font-bold tracking-tight text-white">{title}</h1>
        {subtitle && <p className="text-xs text-zinc-400">{subtitle}</p>}
      </div>
      {right}
    </header>
  );
}

export function DevnetBadge() {
  const { t } = useLang();
  return (
    <a
      href={explorerAddressUrl(TREASURY_PUBLIC_KEY)}
      target="_blank"
      rel="noreferrer"
      title={t.app.devnetTitle}
      className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-violet-200 transition hover:bg-violet-500/20"
    >
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-violet-300 opacity-75" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-violet-300" />
      </span>
      Solana Devnet Live
      <ExternalLink className="h-2.5 w-2.5 opacity-70" aria-hidden />
    </a>
  );
}

export function Waveform({ active, bars = 5, className = "h-4" }: { active: boolean; bars?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-[3px] ${className}`} aria-hidden>
      {Array.from({ length: bars }, (_, i) => (
        <span
          key={i}
          className={`h-full w-[3px] rounded-full bg-current ${active ? "wave-bar" : "scale-y-[0.3]"}`}
          style={active ? { animationDelay: `${(i % 3) * 0.15 + i * 0.05}s` } : undefined}
        />
      ))}
    </span>
  );
}
