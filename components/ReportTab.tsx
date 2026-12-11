"use client";

import { useLang } from "@/components/landing/i18n";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Camera, Check, ExternalLink, Loader2, LocateFixed, Map as MapIcon, ShieldCheck } from "lucide-react";
import { CATEGORIES, CATEGORY_KEYS, SEVERITIES, SEVERITY_KEYS } from "@/lib/categories";
import { MIN_SELF_ANCHOR_SOL, REWARD_SOL, shortAddress } from "@/lib/config";
import { compressImage } from "@/lib/client/photo";
import { useReports } from "@/lib/client/reports";
import { useToast } from "@/lib/client/toast";
import { useWallet } from "@/lib/client/wallet";
import type { Category, EcoReport, Severity } from "@/lib/types";
import { SectionHeader, Spinner, TrustScore } from "./ui";

const LocationPicker = dynamic(() => import("./LocationPicker"), {
  ssr: false,
  loading: () => <div className="h-56 w-full animate-pulse rounded-xl bg-white/[0.03]" />,
});

type Geo = { lat: number; lng: number; accuracy: number | null; source: "gps" | "manual" };
type Step = "idle" | "saving" | "anchoring" | "done";

export function ReportTab({ onDone }: { onDone: (id: string) => void }) {
  const { address, mode, connectDemo, balance, sendMemo, signMessage } = useWallet();
  const { submit, anchor, treasury } = useReports();
  const toast = useToast();
  const { t } = useLang();
  const fileRef = useRef<HTMLInputElement>(null);

  const [photo, setPhoto] = useState<{ preview: string; dataUrl: string; name: string } | null>(null);
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [geo, setGeo] = useState<Geo | null>(null);
  const [geoStatus, setGeoStatus] = useState<"locating" | "ok" | "denied" | "unsupported">("locating");
  const [showPicker, setShowPicker] = useState(false);
  const [category, setCategory] = useState<Category | null>(null);
  const [severity, setSeverity] = useState<Severity>("medium");
  const [description, setDescription] = useState("");
  const [step, setStep] = useState<Step>("idle");
  const selfAnchor = treasury?.funded === false && (balance ?? 0) >= MIN_SELF_ANCHOR_SOL;
  const [result, setResult] = useState<{ report: EcoReport; anchorError?: string } | null>(null);

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setGeoStatus("unsupported");
      setShowPicker(true);
      return;
    }
    setGeoStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setGeo({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, source: "gps" });
        setGeoStatus("ok");
      },
      () => {
        setGeoStatus("denied");
        setShowPicker(true);
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
  }, []);

  useEffect(() => {
    locate();
  }, [locate]);

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.preview);
  }, [photo]);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast(t.app.form.notImage, "error");
      return;
    }
    setPreparingPhoto(true);
    try {
      const dataUrl = await compressImage(file);
      setPhoto({ preview: URL.createObjectURL(file), dataUrl, name: file.name });
    } catch (e) {
      toast(e instanceof Error ? e.message : t.app.form.photoFail, "error");
    } finally {
      setPreparingPhoto(false);
    }
  };

  const reset = () => {
    setPhoto(null);
    setCategory(null);
    setSeverity("medium");
    setDescription("");
    setStep("idle");
    setResult(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const ready = !!photo && !!geo && !!category && !preparingPhoto && step === "idle";

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photo || !geo || !category) return;
    const wallet = address ?? connectDemo();

    setStep("saving");
    let report: EcoReport;
    try {
      report = await submit({
        category,
        severity,
        description,
        lat: geo.lat,
        lng: geo.lng,
        gpsAccuracy: geo.source === "gps" ? geo.accuracy : null,
        walletAddress: wallet,
        imageDataUrl: photo.dataUrl,
      }, signMessage);
    } catch (err) {
      setStep("idle");
      toast(err instanceof Error ? err.message : t.app.form.saveFail, "error");
      return;
    }

    const canSponsor = treasury?.funded && report.status === "verified";
    const canSelfAnchor = !canSponsor && address === wallet && (balance ?? 0) >= MIN_SELF_ANCHOR_SOL;
    if (!canSponsor && !canSelfAnchor) {
      setResult({ report });
      setStep("done");
      return;
    }
    setStep("anchoring");
    try {
      const anchored = await anchor(report.id, wallet, signMessage, canSelfAnchor ? sendMemo : undefined);
      setResult({ report: anchored });
      toast(anchored.rewardLamports ? t.app.form.toastReward(REWARD_SOL) : t.app.form.toastSelf, "success", anchored.explorerUrl ?? undefined);
    } catch (err) {
      setResult({ report, anchorError: err instanceof Error ? err.message : t.app.form.anchorError });
    }
    setStep("done");
  };

  if (step === "done" && result) {
    const r = result.report;
    return (
      <div className="h-full overflow-y-auto">
        <SectionHeader title={t.app.form.sent} subtitle={t.app.form.sentSub} />
        <div className="space-y-3 p-4">
          <Stepper preparingPhoto={false} hasPhoto step="done" anchored={!!r.signature} />
          <StepRow done label={t.app.form.hashDone} detail={r.sha256} mono />
          <StepRow done label={t.app.form.saved} detail={`${r.id} · ${r.lat.toFixed(4)}, ${r.lng.toFixed(4)}`} mono />
          <StepRow
            done={!!r.signature}
            error={result.anchorError}
            label={
              r.signature
                ? r.rewardLamports
                  ? t.app.form.anchoredReward((r.rewardLamports / 1e9).toFixed(3))
                  : t.app.form.anchoredSelf
                : t.app.form.anchorPending
            }
            detail={r.signature ?? result.anchorError}
            mono={!!r.signature}
          />
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-md p-3">
            <TrustScore score={r.trustScore} />
            {r.verificationSummary && (
              <p className="mt-2 flex gap-2 text-xs text-slate-300">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden />
                <span>
                  {r.verificationSummary}
                  {r.verificationSource && (
                    <a href={r.verificationSource} target="_blank" rel="noreferrer" className="ml-1 text-emerald-300 underline">{t.app.form.source}</a>
                  )}
                </span>
              </p>
            )}
          </div>
          {r.explorerUrl && (
            <a href={r.explorerUrl} target="_blank" rel="noreferrer" className="block rounded-xl border border-violet-500/40 bg-violet-500/10 px-4 py-3 text-center text-sm font-semibold text-violet-200">
              {t.app.form.viewTx} <ExternalLink className="inline h-3.5 w-3.5" aria-hidden />
            </a>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => onDone(r.id)} className="rounded-xl bg-emerald-400 px-4 py-3 text-sm font-bold text-slate-950">{t.app.form.viewMap}</button>
            <button type="button" onClick={reset} className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm font-semibold">{t.app.form.newReport}</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="h-full overflow-y-auto">
      <SectionHeader
        title={t.app.form.title}
        subtitle={t.app.form.subtitle}
        right={
          <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-1 font-mono text-[11px] text-zinc-400">
            {address ? `${mode === "demo" ? "demo " : ""}${shortAddress(address)}` : t.app.form.noWallet}
          </span>
        }
      />
      <div className="mx-2 mt-3 space-y-5 rounded-t-3xl border border-b-0 border-white/[0.08] bg-white/[0.02] p-4 pb-8 shadow-[0_-20px_60px_rgba(0,0,0,0.35)]">
        {/* 1. Photo */}
        <section>
          <Label n={1} text={t.app.form.photo} />
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            id="photo-input"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
          <label
            htmlFor="photo-input"
            className="relative flex aspect-video w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-white/10 bg-white/[0.03] text-zinc-400 transition hover:border-emerald-400/60"
          >
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo.preview} alt={t.app.form.preview} className="absolute inset-0 h-full w-full object-cover" />
            ) : preparingPhoto ? (
              <Spinner className="h-6 w-6" />
            ) : (
              <>
                <Camera className="h-10 w-10 text-emerald-400/80" aria-hidden />
                <span className="mt-1 text-sm font-semibold text-slate-200">{t.app.form.takePhoto}</span>
                <span className="text-xs">{t.app.form.cameraHint}</span>
              </>
            )}
          </label>
          {photo && (
            <p className="mt-2 break-all rounded-lg border border-white/[0.06] bg-black/40 px-3 py-2 font-mono text-[11px] text-emerald-300">
              {photo.name}
            </p>
          )}
        </section>

        {/* 2. Location */}
        <section>
          <Label n={2} text={t.app.form.location} />
          <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-md px-3 py-2.5 text-sm">
            <div className="min-w-0">
              {geo ? (
                <>
                  <p className="font-mono text-slate-100">
                    {geo.lat.toFixed(5)}, {geo.lng.toFixed(5)}
                  </p>
                  <p className="text-xs text-zinc-400">
                    {geo.source === "gps" ? `GPS ±${Math.round(geo.accuracy ?? 0)} m` : t.app.form.manual}
                  </p>
                </>
              ) : geoStatus === "locating" ? (
                <p className="flex items-center gap-2 text-zinc-400">
                  <Spinner /> {t.app.form.locating}
                </p>
              ) : (
                <p className="text-amber-300">{t.app.form.gpsUnavailable}</p>
              )}
            </div>
            <div className="flex shrink-0 gap-1.5">
              <button type="button" onClick={locate} className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs">
                <LocateFixed className="h-3.5 w-3.5" aria-hidden /> GPS
              </button>
              <button type="button" onClick={() => setShowPicker((v) => !v)} className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs">
                <MapIcon className="h-3.5 w-3.5" aria-hidden /> {showPicker ? t.app.form.hide : t.app.form.map}
              </button>
            </div>
          </div>
          {showPicker && (
            <div className="mt-2">
              <LocationPicker value={geo} onPick={(lat, lng) => setGeo({ lat, lng, accuracy: null, source: "manual" })} />
              <p className="mt-1 text-[11px] text-zinc-500">{t.app.form.pickHint}</p>
            </div>
          )}
        </section>

        {/* 3. Category */}
        <section>
          <Label n={3} text={t.app.form.category} />
          <div className="grid grid-cols-2 gap-2">
            {CATEGORY_KEYS.map((c) => {
              const m = CATEGORIES[c];
              const on = category === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  aria-pressed={on}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-3 text-left text-sm font-semibold transition ${
                    on ? `${m.bg} ${m.text} border-current` : "border-white/[0.08] bg-white/[0.03] backdrop-blur-md text-slate-300"
                  }`}
                >
                  <m.icon className="h-5 w-5 shrink-0" aria-hidden />
                  {t.cat[c]}
                </button>
              );
            })}
          </div>
        </section>

        {/* 4. Severity */}
        <section>
          <Label n={4} text={t.app.form.severity} />
          <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-md p-1">
            {SEVERITY_KEYS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSeverity(s)}
                aria-pressed={severity === s}
                className={`rounded-lg py-2 text-xs font-bold transition ${severity === s ? `ring-1 ${SEVERITIES[s].badge}` : "text-zinc-400"}`}
              >
                {t.sev[s]}
              </button>
            ))}
          </div>
        </section>

        {/* 5. Description */}
        <section>
          <Label n={5} text={t.app.form.description} />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value.slice(0, 280))}
            rows={3}
            placeholder={t.app.form.placeholder}
            className="w-full resize-none rounded-xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-md px-3 py-2.5 text-sm placeholder:text-slate-600 focus:border-emerald-400/60 focus:outline-none"
          />
          <p className="text-right text-[11px] text-zinc-500">{description.length}/280</p>
        </section>

        <Stepper preparingPhoto={preparingPhoto} hasPhoto={!!photo} step={step} />

        <p id="public-report-notice" className="text-center text-xs text-zinc-400">{t.app.form.publicNotice}</p>
        <button
          type="submit"
          disabled={!ready}
          aria-describedby="public-report-notice"
          className="btn-glow flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-emerald-500 px-4 py-4 text-base font-bold text-slate-950 disabled:from-slate-800 disabled:to-slate-800 disabled:text-zinc-500 disabled:shadow-none"
        >
          {step === "saving" && (
            <>
              <Spinner /> {t.app.form.saving}
            </>
          )}
          {step === "anchoring" && (
            <>
              <Spinner /> {t.app.form.anchoring}
            </>
          )}
          {step === "idle" && (address ? t.app.form.submit : t.app.form.activateSubmit)}
        </button>
        <p className="text-center text-[11px] text-zinc-500">
          {treasury?.funded === false
            ? selfAnchor
              ? t.app.form.footSelf
              : t.app.form.footLater
            : t.app.form.footReward(REWARD_SOL)}
        </p>
      </div>
    </form>
  );
}

function Label({ n, text }: { n: number; text: string }) {
  return (
    <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
      <span className="grid h-5 w-5 place-items-center rounded-full bg-slate-800 text-[10px] text-emerald-300">{n}</span>
      {text}
    </h2>
  );
}

function StepRow({ done, error, label, detail, mono }: { done: boolean; error?: string; label: string; detail?: string | null; mono?: boolean }) {
  return (
    <div className="flex gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-md p-3">
      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${done ? "bg-emerald-400 text-slate-950" : error ? "bg-rose-500 text-white" : "bg-slate-700"}`}>
        {done ? <Check className="h-3.5 w-3.5" aria-hidden /> : error ? <AlertTriangle className="h-3.5 w-3.5" aria-hidden /> : <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold">{label}</p>
        {detail && <p className={`break-all text-[11px] ${mono ? "font-mono" : ""} ${error && !done ? "text-rose-300" : "text-zinc-400"}`}>{detail}</p>}
      </div>
    </div>
  );
}

function Stepper({ preparingPhoto, hasPhoto, step, anchored = false }: { preparingPhoto: boolean; hasPhoto: boolean; step: string; anchored?: boolean }) {
  const { t } = useLang();
  const STEPS = t.app.form.steps;
  const state = (i: number): "done" | "active" | "todo" => {
    if (i === 0) return preparingPhoto ? "active" : hasPhoto ? "done" : "todo";
    if (i === 1) return step === "saving" ? "active" : step === "anchoring" || step === "done" ? "done" : "todo";
    return step === "anchoring" ? "active" : step === "done" && anchored ? "done" : "todo";
  };
  return (
    <ol className="flex items-center gap-1.5 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-2 backdrop-blur-md" aria-label={t.app.form.progress}>
      {STEPS.map((label, i) => {
        const s = state(i);
        return (
          <li key={label} className="flex min-w-0 flex-1 items-center gap-1.5">
            <span
              className={`grid h-6 w-6 shrink-0 place-items-center rounded-full font-mono text-[10px] font-bold transition-all duration-500 ${
                s === "done" ? "bg-emerald-400 text-slate-950 shadow-[0_0_12px_rgba(16,185,129,0.5)]" : s === "active" ? "bg-cyan-400/15 text-cyan-300 ring-1 ring-cyan-400/60" : "bg-white/[0.06] text-zinc-500"
              }`}
            >
              {s === "done" ? <Check className="h-3.5 w-3.5" aria-hidden /> : s === "active" ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : i + 1}
            </span>
            <span className={`truncate text-[11px] font-semibold ${s === "todo" ? "text-zinc-500" : s === "active" ? "text-cyan-200" : "text-white"}`}>{label}</span>
            {i < STEPS.length - 1 && <span className={`h-px min-w-2 flex-1 transition-colors duration-500 ${s === "done" ? "bg-emerald-400/60" : "bg-white/10"}`} />}
          </li>
        );
      })}
    </ol>
  );
}
