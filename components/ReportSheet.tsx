"use client";

import { reportTitle, timeAgoT, useLang } from "@/components/landing/i18n";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { BadgeCheck, Check, ExternalLink, MapPin, ShieldCheck, Square, Volume2, X } from "lucide-react";
import { reportSpeechText } from "@/lib/briefing";
import { explorerAddressUrl, MIN_SELF_ANCHOR_SOL, shortAddress } from "@/lib/config";
import { useReports } from "@/lib/client/reports";
import { speak, stopSpeech } from "@/lib/client/speech";
import { useToast } from "@/lib/client/toast";
import { useWallet } from "@/lib/client/wallet";
import type { EcoReport } from "@/lib/types";
import { CategoryBadge, SeverityBadge, Spinner, TrustScore, Waveform } from "./ui";

export function ReportSheet({ report: r, onClose }: { report: EcoReport; onClose: () => void }) {
  const { address, connectDemo, balance, sendMemo, signMessage } = useWallet();
  const { confirm, remove, anchor, anchorStates, hasPendingAnchor, treasury } = useReports();
  const toast = useToast();
  const { t, lang } = useLang();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [photo, setPhoto] = useState<{ id: string; url: string } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const anchorState = anchorStates[r.id]?.status;

  useEffect(() => () => stopSpeech(), []);
  useLayoutEffect(() => {
    const sheet = dialog.current;
    if (!sheet) return;
    sheet.showModal();
    return () => sheet.close();
  }, []);
  useEffect(() => {
    stopSpeech();
    setPlaying(false);
  }, [r.id]);

  useEffect(() => {
    if (r.imageUrl) return;
    const request = new AbortController();
    fetch(`/api/reports/${encodeURIComponent(r.id)}`, { signal: request.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => { if (typeof data?.imageUrl === "string") setPhoto({ id: r.id, url: data.imageUrl }); })
      .catch(() => undefined);
    return () => request.abort();
  }, [r.id, r.imageUrl]);

  const imageUrl = r.imageUrl ?? (photo?.id === r.id ? photo.url : null);

  const alreadyConfirmed = !!address && r.confirmedBy.includes(address);
  const isOwn = !!address && r.walletAddress === address;
  const eligible = r.photoVerified && r.status === "verified";
  const selfAnchor = !(treasury?.funded && eligible) && isOwn && (balance ?? 0) >= MIN_SELF_ANCHOR_SOL;
  const recoveringAnchor = !!address && isOwn && hasPendingAnchor(r.id, address);
  const anchorBlocked = !isOwn || (!recoveringAnchor && !(treasury?.configured && eligible) && !selfAnchor);

  const onConfirm = async () => {
    const wallet = address ?? connectDemo();
    setConfirming(true);
    try {
      const updated = await confirm(r.id, wallet, signMessage);
      toast(t.app.sheet.toastConfirmed(updated.trustScore), "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : t.app.sheet.confirmFail, "error");
    } finally {
      setConfirming(false);
    }
  };

  const onDelete = async () => {
    if (!address || !isOwn || deleting || r.source !== "citizen") return;
    if (!window.confirm(lang === "es"
      ? "¿Borrar este reporte? Se retirará del mapa y la foto quedará en cola para borrado. Lo publicado en Solana no se puede retirar."
      : "Delete this report? It will be removed from the map and its photo queued for deletion. Solana records cannot be removed.")) return;
    setDeleting(true);
    try {
      await remove(r.id, address, signMessage);
      onClose();
      toast(lang === "es" ? "Reporte borrado" : "Report deleted", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : (lang === "es" ? "No se pudo borrar" : "Could not delete"), "error");
    } finally {
      setDeleting(false);
    }
  };

  const onAudio = async () => {
    if (playing) {
      stopSpeech();
      setPlaying(false);
      return;
    }
    setPlaying(true);
    const { engine } = await speak({ text: reportSpeechText(r) }, () => setPlaying(false));
    if (engine === "none") toast(t.app.sheet.noAudio, "error");
  };

  const onAnchor = async () => {
    if (!address || anchorBlocked) return;
    try {
      const updated = await anchor(r.id, address, signMessage, selfAnchor ? sendMemo : undefined);
      toast(updated.rewardLamports ? t.app.sheet.anchoredTreasury : t.app.sheet.anchoredSelf, "success", updated.explorerUrl ?? undefined);
    } catch (e) {
      toast(e instanceof Error ? e.message : t.app.sheet.anchorError, "error");
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]");
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }}
      className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] top-auto mx-auto w-full max-w-md max-h-[74dvh] animate-sheet-up overflow-y-auto rounded-t-3xl border-t border-white/10 bg-[#070a0f]/95 text-slate-100 shadow-[0_-20px_60px_rgba(0,0,0,0.6)] backdrop-blur-xl backdrop:bg-black/40"
    >
      <div className="sticky top-0 z-10 flex justify-end bg-gradient-to-b from-[#070a0f] to-transparent px-3 py-2">
        <button type="button" onClick={onClose} aria-label={t.app.sheet.close} className="grid h-10 w-10 place-items-center rounded-full bg-slate-800 text-slate-100">
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>
      <div className="px-4 pb-5">
        {imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt={r.title} className="mb-3 aspect-video w-full rounded-2xl border border-slate-800 object-cover" />
        )}
        <div className="flex flex-wrap items-center gap-2">
          <CategoryBadge category={r.category} />
          <SeverityBadge severity={r.severity} />
          {r.source === "citizen" && (
            <span className="rounded-full bg-emerald-400/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/40">{t.app.sheet.citizen}</span>
          )}
        </div>
        <h2 id={titleId} className="mt-2 text-lg font-bold leading-snug">{reportTitle(r, lang, t)}</h2>
        <p className="flex items-center gap-1 text-xs text-zinc-400">
          <MapPin className="h-3 w-3 shrink-0" aria-hidden /> {r.locationName} · {timeAgoT(r.createdAt, t)}
        </p>
        <p className="mt-2 text-sm text-slate-300">{r.description}</p>

        {r.metrics.length > 0 && (
          <dl className="mt-3 grid grid-cols-2 gap-2">
            {r.metrics.map((m) => (
              <div key={m.label} className="rounded-xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-md px-3 py-2">
                <dt className="text-[10px] uppercase tracking-wider text-zinc-400">{m.label}</dt>
                <dd className="font-mono text-sm font-semibold text-slate-100">{m.value}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-md p-3">
          <TrustScore score={r.trustScore} />
          <p className="mt-1 text-xs text-zinc-400">
            {r.confirmations} {t.app.sheet.confirmations} · SHA-256 <span className="font-mono text-slate-300">{r.sha256.slice(0, 10)}…</span>
          </p>
          {!!r.corroborations && (
            <p className="mt-1 text-xs text-zinc-400">
              {r.corroborations} {lang === "es" ? "wallet(s) con reportes cercanos en tiempo y distancia" : "wallet(s) with reports close in time and distance"}
            </p>
          )}
          {r.verificationSummary && (
            <div className="mt-2 flex gap-2 rounded-xl bg-slate-950/60 p-2 text-xs text-slate-300">
              <ShieldCheck className={`mt-0.5 h-4 w-4 shrink-0 ${r.status === "pending" ? "text-amber-300" : "text-emerald-400"}`} aria-hidden />
              <span>
                {r.verificationSummary}
                {r.verificationSource && (
                  <a href={r.verificationSource} target="_blank" rel="noreferrer" className="ml-1 inline-flex items-center gap-0.5 text-emerald-300 underline">
                    {t.app.sheet.source} <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                )}
              </span>
            </div>
          )}
        </div>

        <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <button
            type="button"
            onClick={onConfirm}
            disabled={confirming || alreadyConfirmed || isOwn}
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-3 text-sm font-bold text-slate-950 transition active:scale-[0.98] disabled:bg-slate-800 disabled:text-zinc-400"
          >
            {confirming ? <Spinner /> : alreadyConfirmed ? <BadgeCheck className="h-4 w-4" aria-hidden /> : <Check className="h-4 w-4" aria-hidden />}
            {alreadyConfirmed ? t.app.sheet.confirmed : isOwn ? t.app.sheet.own : t.app.sheet.confirm}
          </button>
          <button
            type="button"
            onClick={onAudio}
            aria-label={playing ? t.app.sheet.stopAudio : t.app.sheet.listen}
            className={`grid w-14 place-items-center rounded-xl border text-lg transition ${playing ? "border-amber-400 bg-amber-400/15 text-amber-300" : "border-white/10 bg-white/[0.04] text-slate-200"}`}
          >
            {playing ? <span className="flex items-center gap-1"><Waveform active bars={3} className="h-3.5" /><Square className="h-3 w-3" fill="currentColor" aria-hidden /></span> : <Volume2 className="h-5 w-5" aria-hidden />}
          </button>
        </div>

        <div className="mt-2">
          {r.explorerUrl ? (
            <a
              href={r.explorerUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl border border-violet-500/40 bg-violet-500/10 px-4 py-3 text-sm font-semibold text-violet-200"
            >
              <SolanaGlyph /> {t.app.sheet.viewProof} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </a>
          ) : (
            <button
              type="button"
              onClick={onAnchor}
              disabled={anchorState === "pending" || anchorBlocked}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-violet-500/40 bg-violet-500/10 px-4 py-3 text-sm font-semibold text-violet-200 disabled:opacity-50"
            >
              {anchorState === "pending" ? <Spinner /> : <SolanaGlyph />}
              {anchorState === "pending"
                ? t.app.sheet.anchoring
                : selfAnchor
                  ? t.app.sheet.selfAnchor
                  : anchorBlocked
                    ? t.app.sheet.noFunds
                    : t.app.sheet.anchor}
            </button>
          )}
          {isOwn && r.source === "citizen" && (
            <button type="button" onClick={onDelete} disabled={deleting || confirming || anchorState === "pending"}
              className="mt-3 w-full rounded-xl border border-rose-400/30 px-3 py-2 text-xs text-rose-300 disabled:opacity-50">
              {deleting ? (lang === "es" ? "Borrando…" : "Deleting…") : (lang === "es" ? "Borrar mi reporte" : "Delete my report")}
            </button>
          )}
          {r.walletAddress && (
            <p className="mt-2 text-center text-[11px] text-zinc-400">
              {t.app.sheet.reporter}{" "}
              <a className="font-mono text-zinc-400 underline" href={explorerAddressUrl(r.walletAddress)} target="_blank" rel="noreferrer">
                {shortAddress(r.walletAddress)}
              </a>
            </p>
          )}
        </div>
      </div>
    </dialog>
  );
}

export function SolanaGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <defs>
        <linearGradient id="sol" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9945FF" />
          <stop offset="1" stopColor="#14F195" />
        </linearGradient>
      </defs>
      <path fill="url(#sol)" d="M5 17h13l-2 2H3l2-2Zm0-6h13l-2 2H3l2-2Zm2-6h13l-2 2H5l2-2Z" />
    </svg>
  );
}
