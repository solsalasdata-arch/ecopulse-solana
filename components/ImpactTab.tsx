"use client";

import { LangToggle, reportTitle, timeAgoT, useLang } from "@/components/landing/i18n";
import { useMemo, useState } from "react";
import { Anchor, BadgeCheck, Download, ExternalLink, RefreshCw, Zap } from "lucide-react";
import { CATEGORIES } from "@/lib/categories";
import { explorerAddressUrl, MIN_SELF_ANCHOR_SOL, REWARD_SOL, shortAddress } from "@/lib/config";
import { formatSol } from "@/lib/format";
import { exportDataset } from "@/lib/client/export";
import { useReports } from "@/lib/client/reports";
import { useToast } from "@/lib/client/toast";
import { useWallet } from "@/lib/client/wallet";
import { SolanaGlyph } from "./ReportSheet";
import { LoadMoreReports } from "./LoadMoreReports";
import { SectionHeader, Spinner, TrustScore } from "./ui";

export function ImpactTab({ onOpen }: { onOpen: (id: string) => void }) {
  const w = useWallet();
  const { reports, backend, treasury, anchor, anchorStates, hasPendingAnchor } = useReports();
  const toast = useToast();
  const { t, lang } = useLang();
  const [airdropping, setAirdropping] = useState(false);

  const mine = useMemo(() => (w.address ? reports.filter((r) => r.walletAddress === w.address) : []), [reports, w.address]);
  const verified = mine.filter((r) => r.signature);
  const earned = verified.reduce((s, r) => s + r.rewardLamports, 0) / 1e9;
  const confirmationsGiven = w.address ? reports.filter((r) => r.confirmedBy.includes(w.address!)).length : 0;
  const avgTrust = mine.length ? Math.round(mine.reduce((s, r) => s + r.trustScore, 0) / mine.length) : 0;

  const onAirdrop = async () => {
    setAirdropping(true);
    try {
      await w.requestAirdrop();
      toast(t.app.impact.airdropOk, "success");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      const closed = /410|faucet is closed/i.test(msg);
      const limited = /429|limit/i.test(msg);
      toast(
        closed ? t.app.impact.faucetClosed : limited ? t.app.impact.faucetLimited : t.app.impact.airdropFail,
        "error",
      );
      if (w.address) navigator.clipboard?.writeText(w.address).catch(() => undefined);
      window.open("https://faucet.solana.com", "_blank", "noopener");
    } finally {
      setAirdropping(false);
    }
  };

  const hasFee = (w.balance ?? 0) >= MIN_SELF_ANCHOR_SOL;
  const canSponsor = (r: (typeof mine)[number]) => treasury?.funded && r.photoVerified && r.status === "verified";
  const canRetry = (r: (typeof mine)[number]) => hasFee || (!!w.address && hasPendingAnchor(r.id, w.address))
    || (treasury?.configured && r.photoVerified && r.status === "verified");
  const onRetry = async (report: (typeof mine)[number]) => {
    if (!w.address) return;
    try {
      const r = await anchor(report.id, w.address, w.signMessage, !canSponsor(report) && hasFee ? w.sendMemo : undefined);
      toast(r.rewardLamports ? t.app.impact.anchoredT : t.app.impact.anchoredS, "success", r.explorerUrl ?? undefined);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Error", "error");
    }
  };

  return (
    <div className="h-full overflow-y-auto">
      <SectionHeader title={t.app.impact.title} subtitle={t.app.impact.subtitle} right={<LangToggle />} />
      <div className="space-y-4 p-4 pb-8">
        {/* Wallet card */}
        <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-white/[0.04] via-white/[0.02] to-emerald-950/60 p-4">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-emerald-400/10 blur-2xl" />
          {w.address ? (
            <>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-zinc-400">
                  <SolanaGlyph /> Solana Devnet · {w.mode === "demo" ? "Demo Wallet" : w.mode === "phantom" ? "Phantom" : "Solflare"}
                </span>
                <button type="button" onClick={() => w.disconnect()} className="text-xs text-zinc-400 underline">{t.app.impact.disconnect}</button>
              </div>
              <p className="mt-3 font-mono text-3xl font-bold text-emerald-300">{formatSol(w.balance, 4, lang)}</p>
              <a href={explorerAddressUrl(w.address)} target="_blank" rel="noreferrer" className="mt-1 block font-mono text-xs text-zinc-400 underline">
                {shortAddress(w.address, 8)} <ExternalLink className="inline h-3 w-3" aria-hidden />
              </a>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onAirdrop}
                  disabled={airdropping}
                  className="flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-3 py-2.5 text-sm font-bold text-slate-950 disabled:opacity-60"
                >
                  {airdropping && <Spinner />} Airdrop 1 SOL
                </button>
                <button type="button" onClick={() => w.refreshBalance()} className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm font-semibold">
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden /> {t.app.impact.refresh}
                </button>
              </div>
              {w.mode === "demo" && (
                <p className="mt-3 text-[11px] text-zinc-500">
                  {t.app.impact.demoNote}{" "}
                  <button type="button" onClick={w.resetDemo} className="underline">{t.app.impact.another}</button>
                </p>
              )}
            </>
          ) : (
            <>
              <p className="text-base font-bold">{t.app.impact.connect}</p>
              <p className="mb-3 text-xs text-zinc-400">{t.app.impact.connectHint}</p>
              <button
                type="button"
                onClick={w.connectDemo}
                className="mb-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 py-3 text-sm font-black text-slate-950 shadow-lg shadow-amber-500/30"
              >
                <Zap className="h-4 w-4" fill="currentColor" aria-hidden /> {t.app.impact.judgeCta}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => w.connectInjected("phantom")} disabled={w.connecting} className="rounded-xl border border-violet-400/40 bg-violet-500/10 px-3 py-2.5 text-sm font-semibold text-violet-200">
                  Phantom
                </button>
                <button type="button" onClick={() => w.connectInjected("solflare")} disabled={w.connecting} className="rounded-xl border border-orange-400/40 bg-orange-500/10 px-3 py-2.5 text-sm font-semibold text-orange-200">
                  Solflare
                </button>
              </div>
            </>
          )}
          {w.error && <p className="mt-2 text-xs text-rose-300">{w.error}</p>}
        </section>

        {/* Stats */}
        <section className="grid grid-cols-2 gap-2">
          <Stat label={t.app.impact.sent} value={mine.length} />
          <Stat label={t.app.impact.verified} value={verified.length} accent="text-emerald-300" />
          <Stat label={t.app.impact.rewards} value={`${earned.toFixed(3)} SOL`} accent="text-amber-300" />
          <Stat label={t.app.impact.given} value={confirmationsGiven} />
        </section>
        {mine.length > 0 && (
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-md p-3">
            <TrustScore score={avgTrust} />
            <p className="mt-1 text-[11px] text-zinc-500">{t.app.impact.avgRep}</p>
          </div>
        )}

        {/* History */}
        <section>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">{t.app.impact.history}</h2>
          {mine.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-800 p-4 text-center text-sm text-zinc-500">
              {t.app.impact.emptyA} <span className="text-emerald-300">{t.app.nav.report}</span> {t.app.impact.emptyB}
            </p>
          ) : (
            <ul className="space-y-2">
              {mine.map((r) => {
                const pending = anchorStates[r.id]?.status === "pending";
                return (
                  <li key={r.id} className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3">
                    <button type="button" onClick={() => onOpen(r.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                      <CategoryIcon category={r.category} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{reportTitle(r, lang, t)}</span>
                        <span className="flex items-center gap-1 text-xs text-zinc-400">
                          {timeAgoT(r.createdAt, t)} · Trust {r.trustScore} · {r.confirmations} <BadgeCheck className="h-3 w-3" aria-hidden />
                        </span>
                      </span>
                    </button>
                    {r.explorerUrl ? (
                      <a href={r.explorerUrl} target="_blank" rel="noreferrer" className="flex shrink-0 items-center gap-1 rounded-lg bg-emerald-400/10 px-2 py-1 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/40">
                        {r.rewardLamports ? `+${(r.rewardLamports / 1e9).toFixed(3)} SOL` : "On-chain"} <ExternalLink className="h-3 w-3" aria-hidden />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onRetry(r)}
                        disabled={pending || !canRetry(r)}
                        className="flex shrink-0 items-center gap-1 rounded-lg bg-amber-400/10 px-2 py-1 text-[11px] font-semibold text-amber-300 ring-1 ring-amber-400/40 disabled:opacity-50"
                      >
                        {pending ? <Spinner className="h-3 w-3" /> : <Anchor className="h-3 w-3" aria-hidden />} {t.app.impact.anchor}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <LoadMoreReports />
        {/* Export */}
        <section className="rounded-2xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-md p-4">
          <h2 className="text-sm font-bold">{t.app.impact.export}</h2>
          <p className="mb-3 text-xs text-zinc-400">
            {t.app.impact.exportText(reports.length)}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => exportDataset(reports, "geojson")} className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-400 px-3 py-2.5 text-sm font-bold text-slate-950">
              <Download className="h-4 w-4" aria-hidden /> GeoJSON
            </button>
            <button type="button" onClick={() => exportDataset(reports, "csv")} className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/50 px-3 py-2.5 text-sm font-bold text-emerald-300">
              <Download className="h-4 w-4" aria-hidden /> CSV
            </button>
          </div>
        </section>

        {/* Network */}
        <section className="space-y-1 rounded-2xl border border-slate-800 p-4 text-xs text-zinc-400">
          <Row k={t.app.impact.network} v="Solana Devnet" />
          <Row k={t.app.impact.reward} v={`${REWARD_SOL} SOL`} />
          <Row k={t.app.impact.program} v="SPL Memo" />
          <Row
            k="Treasury"
            v={
              treasury?.address ? (
                <a href={explorerAddressUrl(treasury.address)} target="_blank" rel="noreferrer" className="font-mono underline">
                  {shortAddress(treasury.address)}
                </a>
              ) : (
                <span className="text-amber-300">{t.app.impact.notConfigured}</span>
              )
            }
          />
          <Row k={t.app.impact.storage} v={backend === "supabase" ? "Supabase" : t.app.impact.memory} />
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value, accent = "text-slate-100" }: { label: string; value: string | number; accent?: string }) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-md p-3">
      <p className={`font-mono text-xl font-bold ${accent}`}>{value}</p>
      <p className="text-[11px] text-zinc-500">{label}</p>
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <span>{k}</span>
      <span className="text-slate-200">{v}</span>
    </div>
  );
}

function CategoryIcon({ category }: { category: keyof typeof CATEGORIES }) {
  const c = CATEGORIES[category];
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ background: `${c.color}22`, color: c.color }}>
      <c.icon className="h-4 w-4" aria-hidden />
    </span>
  );
}
