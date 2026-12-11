"use client";

import { LangToggle, reportTitle, timeAgoT, useLang } from "@/components/landing/i18n";
import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, Headphones, Link2, Square } from "lucide-react";
import { bySeverity } from "@/lib/briefing";
import { isActiveAlert } from "@/lib/alert-status";
import { CATEGORIES, SEVERITIES } from "@/lib/categories";
import { useReports } from "@/lib/client/reports";
import { speak, stopSpeech } from "@/lib/client/speech";
import { useToast } from "@/lib/client/toast";
import { ZONES, type Zone } from "@/lib/zones";
import { SectionHeader, SeverityBadge, TrustScore, Waveform } from "./ui";

export function AlertsTab({ onOpen }: { onOpen: (id: string) => void }) {
  const { reports, loading, backend, stale } = useReports();
  const toast = useToast();
  const { t, lang } = useLang();
  const [zone, setZone] = useState<Zone>("all");
  const [playing, setPlaying] = useState(false);
  const [loadingVoice, setLoadingVoice] = useState(false);
  const [voice, setVoice] = useState<{ engine: string; text: string } | null>(null);

  useEffect(() => () => stopSpeech(), []);

  const sorted = useMemo(
    () =>
      (backend === "supabase" && !stale ? reports : [])
        .filter((report) => ZONES[zone].test(report) && isActiveAlert(report))
        .sort(bySeverity),
    [backend, reports, stale, zone],
  );

  const counts = useMemo(() => {
    const c = { critical: 0, high: 0, medium: 0, low: 0 };
    sorted.forEach((r) => c[r.severity]++);
    return c;
  }, [sorted]);

  const onBriefing = async () => {
    if (playing) {
      stopSpeech();
      setPlaying(false);
      return;
    }
    setLoadingVoice(true);
    setPlaying(true);
    const res = await speak({ zone }, () => setPlaying(false));
    setLoadingVoice(false);
    setVoice(res);
    if (res.engine === "browser") toast(t.app.alerts.toastBrowser, "info");
    if (res.engine === "none") {
      setPlaying(false);
      toast(t.app.alerts.toastNoAudio, "error");
    }
  };

  return (
    <div className="h-full overflow-y-auto">
      <SectionHeader title={t.app.alerts.title} subtitle={t.app.alerts.subtitle} right={<LangToggle />} />
      <div className="space-y-4 p-4">
        <p className="text-xs text-zinc-400">
          {lang === "es" ? "Alertas ciudadanas recientes; no reemplazan los avisos oficiales." : "Recent citizen alerts do not replace official warnings."}{" "}
          <a href="https://www.smn.gob.ar/alertas" target="_blank" rel="noreferrer" className="underline">SMN Argentina</a>
        </p>
        <button
          type="button"
          onClick={onBriefing}
          disabled={stale && !playing}
          className={`relative flex w-full items-center gap-4 overflow-hidden rounded-2xl border p-4 text-left transition active:scale-[0.99] ${
            playing ? "border-amber-400/70 bg-amber-400/10" : "border-emerald-400/40 bg-gradient-to-br from-emerald-500/15 to-white/[0.02]"
          }`}
        >
          <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-full text-2xl ${playing ? "bg-amber-400 text-slate-950" : "bg-emerald-400 text-slate-950"}`}>
            {playing ? <Square className="h-5 w-5" fill="currentColor" aria-hidden /> : <Headphones className="h-6 w-6" aria-hidden />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-bold">
              {loadingVoice ? t.app.alerts.generating : playing ? t.app.alerts.playing : t.app.alerts.listen}
            </span>
            <span className="block text-xs text-zinc-400">
              {t.app.alerts.zones[zone]} · {t.app.alerts.top3} · {voice?.engine === "browser" ? t.app.alerts.browserVoice : t.app.alerts.aiVoice}
            </span>
          </span>
          <span className={playing ? "text-amber-300" : "text-emerald-400/50"}>
            <Waveform active={playing && !loadingVoice} bars={7} className="h-7" />
          </span>
        </button>
        {voice?.text && (
          <p className="-mt-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs italic text-zinc-400">&ldquo;{voice.text}&rdquo;</p>
        )}

        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {(Object.keys(ZONES) as Zone[]).map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZone(z)}
              aria-pressed={zone === z}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium ${zone === z ? "border-emerald-400/60 bg-emerald-400/10 text-emerald-300" : "border-white/[0.08] bg-white/[0.02] text-zinc-400"}`}
            >
              {t.app.alerts.zones[z]}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-4 gap-2 text-center">
          {(["critical", "high", "medium", "low"] as const).map((s) => (
            <div key={s} className="rounded-xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-md py-2">
              <div className={`mx-auto mb-1 h-1.5 w-6 rounded-full ${SEVERITIES[s].dot}`} />
              <div className="font-mono text-lg font-bold">{counts[s]}</div>
              <div className="text-[10px] uppercase tracking-wider text-zinc-500">{t.sev[s]}</div>
            </div>
          ))}
        </div>

        {loading && <p className="text-center text-sm text-zinc-500">{t.app.alerts.loading}</p>}

        <ul className="space-y-2.5">
          {sorted.map((r) => {
            const c = CATEGORIES[r.category];
            return (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => onOpen(r.id)}
                  className="flex w-full gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3 text-left transition hover:border-slate-700 active:scale-[0.99]"
                  style={{ boxShadow: r.severity === "critical" ? "inset 3px 0 0 #f43f5e" : r.severity === "high" ? "inset 3px 0 0 #f97316" : undefined }}
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl" style={{ background: `${c.color}22`, boxShadow: `0 0 0 1px ${c.color}55`, color: c.color }}>
                    <c.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <SeverityBadge severity={r.severity} />
                      <TrustScore score={r.trustScore} compact />
                    </span>
                    <span className="mt-1 block truncate text-sm font-semibold">{reportTitle(r, lang, t)}</span>
                    <span className="flex items-center gap-1 truncate text-xs text-zinc-400">
                      <span className="truncate">{r.locationName} · {timeAgoT(r.createdAt, t)} · {r.confirmations}</span>
                      <BadgeCheck className="h-3 w-3 shrink-0" aria-hidden />
                      {r.signature && <Link2 className="h-3 w-3 shrink-0 text-violet-300" aria-label="on-chain" />}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
