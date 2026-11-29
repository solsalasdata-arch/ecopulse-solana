"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Camera,
  Check,
  Coins,
  Copy,
  Cpu,
  Database,
  ExternalLink,
  Fingerprint,
  Globe2,
  Github,
  Languages,
  Link2,
  Map as MapIcon,
  MessageCircleOff,
  Radio,
  ShieldCheck,
  ShieldQuestion,
  Smartphone,
  Sparkles,
  Timer,
  Volume2,
  Zap,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CATEGORIES } from "@/lib/categories";
import { explorerAddressUrl, MEMO_PROGRAM_ID, REWARD_SOL, SOLANA_RPC_URL, TREASURY_PUBLIC_KEY } from "@/lib/config";
import { buildSeedReports } from "@/lib/seed";
import type { EcoReport, Severity } from "@/lib/types";
import { ActivityArea, CategoryDonut, SeverityBars, TrustGauge } from "./Charts";
import { Globe, type GlobeMarker } from "./Globe";
import { LangProvider, useLang, type Lang } from "./i18n";
import { CountUp, Reveal, TiltCard } from "./motion";

const REPO = "https://github.com/solsalasdata-arch/ecopulse-solana";
const MARKER_SIZE: Record<Severity, number> = { low: 0.035, medium: 0.05, high: 0.065, critical: 0.085 };
const GLASS = "glass rounded-3xl";

export function Landing() {
  return (
    <LangProvider>
      <LandingContent />
    </LangProvider>
  );
}

function LandingContent() {
  const [reports, setReports] = useState<EcoReport[]>(() => buildSeedReports());
  const [backend, setBackend] = useState<string>("seed");

  useEffect(() => {
    fetch("/api/reports")
      .then((r) => r.json())
      .then((j) => {
        if (j?.ok && Array.isArray(j.reports) && j.reports.length) {
          setReports(j.reports);
          setBackend(j.backend);
        }
      })
      .catch(() => {});
  }, []);

  const stats = useMemo(() => {
    const n = reports.length || 1;
    return {
      total: reports.length,
      trust: reports.reduce((a, r) => a + r.trustScore, 0) / n,
      confirmations: reports.reduce((a, r) => a + r.confirmations, 0),
      critical: reports.filter((r) => r.severity === "critical" || r.severity === "high").length,
    };
  }, [reports]);

  const byTrust = useMemo(() => [...reports].sort((a, b) => b.trustScore - a.trustScore), [reports]);
  const markers = useMemo(
    () => byTrust.map((r) => ({ lat: r.lat, lng: r.lng, size: MARKER_SIZE[r.severity], color: CATEGORIES[r.category].color })),
    [byTrust],
  );

  return (
    <div className="relative overflow-x-hidden bg-[#05070a] text-zinc-100">
      <Nav />
      <Hero markers={markers} featured={byTrust[0]} />
      <Ticker reports={reports} />
      <Judges />
      <Problem />
      <HowItWorks />
      <LiveData reports={reports} stats={stats} backend={backend} />
      <ProofFeed reports={reports} backend={backend} />
      <Pilot reports={reports} />
      <Showcase />
      <Architecture featured={byTrust[0]} />
      <FinalCta />
      <Footer />
    </div>
  );
}

function Logo() {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2 font-display font-bold tracking-tight">
      <Image src="/icons/icon-192.png" alt="" width={28} height={28} className="rounded-lg" />
      <span>
        Eco<span className="text-emerald-400">Pulse</span>
      </span>
    </Link>
  );
}

function LangToggle() {
  const { lang, setLang } = useLang();
  const opts: Lang[] = ["en", "es"];
  return (
    <div role="group" aria-label="Language" className="flex rounded-full border border-white/10 bg-white/[0.04] p-0.5 font-mono text-xs">
      {opts.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => setLang(o)}
          aria-pressed={lang === o}
          className={`rounded-full px-2.5 py-1 font-semibold uppercase transition ${
            lang === o ? "bg-emerald-400 text-slate-950" : "text-zinc-400 hover:text-white"
          }`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

function Nav() {
  const { t } = useLang();
  const links: [string, string][] = [
    ["#judges", t.nav.judges],
    ["#como", t.nav.how],
    ["#datos", t.nav.data],
    ["#feed", t.nav.feed],
    ["#stack", t.nav.arch],
  ];
  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:top-4 sm:pt-0">
      <nav className="glass-dark mx-auto flex max-w-5xl items-center gap-3 rounded-2xl px-4 py-2 shadow-[0_10px_40px_rgba(0,0,0,0.45)] sm:gap-6 sm:rounded-full sm:pl-5 sm:pr-2">
        <Logo />
        <div className="hidden gap-5 text-sm text-zinc-400 lg:flex">
          {links.map(([href, label]) => (
            <a key={href} href={href} className="transition hover:text-white">
              {label}
            </a>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <LangToggle />
          <Link href="/app" className="hidden text-sm text-zinc-400 transition hover:text-white md:block">
            {t.nav.openApp}
          </Link>
          <Link
            href="/app?judge=1"
            className="btn-glow inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-emerald-400 px-3.5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-300"
          >
            <Zap className="h-4 w-4" fill="currentColor" aria-hidden /> Judge Mode
          </Link>
        </div>
      </nav>
    </header>
  );
}

function Aurora() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <motion.div
        className="absolute -left-32 top-10 h-[24rem] w-[24rem] rounded-full bg-emerald-500/20 blur-[90px] will-change-transform md:h-[28rem] md:w-[28rem]"
        animate={{ x: [0, 80, 0], y: [0, 40, 0] }}
        transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute right-0 top-40 h-[20rem] w-[20rem] rounded-full bg-cyan-500/15 blur-[90px] will-change-transform md:h-[24rem] md:w-[24rem]"
        animate={{ x: [0, -60, 0], y: [0, 60, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
      />
      <div className="landing-grid absolute inset-0" />
    </div>
  );
}

function Hero({ markers, featured }: { markers: GlobeMarker[]; featured?: EcoReport }) {
  const { t, lang } = useLang();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const globeY = useTransform(scrollYProgress, [0, 1], [0, 120]);
  const globeScale = useTransform(scrollYProgress, [0, 1], [1, 0.88]);
  const FeaturedIcon = featured ? CATEGORIES[featured.category].icon : Activity;
  const wordsA = t.hero.titleA.split(" ");
  const wordsB = t.hero.titleB.split(" ");

  return (
    <section ref={ref} className="relative overflow-hidden pb-16 pt-24 md:min-h-[100svh] md:pt-28">
      <Aurora />
      <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-5 md:grid-cols-[1.1fr_1fr] md:gap-10">
        <div className="min-w-0 pt-4 md:pt-10">
          <motion.a
            href={explorerAddressUrl(TREASURY_PUBLIC_KEY)}
            target="_blank"
            rel="noreferrer"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex max-w-full items-start gap-2 rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.07] px-3 py-1.5 text-[11px] font-medium leading-snug text-emerald-200 sm:items-center sm:rounded-full sm:text-xs"
          >
            <span className="relative mt-1 flex h-2 w-2 shrink-0 sm:mt-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <span className="flex flex-wrap gap-y-0.5">
              {t.hero.badge.map((b, i) => (
                <span key={b} className="whitespace-nowrap">
                  {i > 0 && <span className="px-1.5 text-emerald-400/50">•</span>}
                  {b}
                </span>
              ))}
            </span>
          </motion.a>

          <h1
            key={lang}
            className="mt-6 font-display text-[2.35rem] font-bold leading-[1.04] tracking-[-0.03em] text-white [text-wrap:balance] min-[400px]:text-[2.6rem] sm:text-6xl lg:text-[4.25rem]"
          >
            {[...wordsA, ...wordsB].map((w, i) => (
              <motion.span
                key={`${w}-${i}`}
                className={`mr-[0.22em] inline-block ${i >= wordsA.length ? "landing-gradient-text" : "text-title"}`}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.05 + i * 0.06, ease: [0.2, 0.8, 0.2, 1] }}
              >
                {w}
              </motion.span>
            ))}
          </h1>

          <motion.p
            className="mt-5 max-w-xl text-base leading-relaxed text-zinc-300 sm:text-lg"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            {t.hero.subtitle}
          </motion.p>

          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.65 }} className="mt-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <div className="flex flex-col">
                <Link
                  href="/app?judge=1"
                  className="group inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-emerald-400 px-4 py-3.5 text-[15px] font-semibold sm:px-6 sm:text-base text-slate-950 btn-glow hover:bg-emerald-300"
                >
                  <Zap className="h-5 w-5 shrink-0" fill="currentColor" aria-hidden />
                  {t.hero.primary}
                  <ArrowRight className="hidden h-4 w-4 shrink-0 transition group-hover:translate-x-1 min-[400px]:block" aria-hidden />
                </Link>
                <span className="mt-2 text-center font-mono text-[11px] text-emerald-300/80 sm:text-left">{t.hero.micro}</span>
              </div>
              <Link
                href="/app"
                className="inline-flex items-center justify-center gap-2 self-start rounded-2xl border border-white/15 bg-white/[0.03] px-6 py-3.5 font-semibold text-white transition hover:border-white/30 hover:bg-white/[0.07] max-sm:w-full"
              >
                <MapIcon className="h-5 w-5" aria-hidden /> {t.hero.secondary}
              </Link>
            </div>
            <a
              href={REPO}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex items-center gap-1.5 text-sm text-zinc-400 transition hover:text-white"
            >
              <Github className="h-4 w-4" aria-hidden /> {t.hero.repo} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </a>
          </motion.div>
        </div>

        <motion.div className="relative mx-auto w-full max-w-[30rem] md:max-w-[34rem]" style={{ y: globeY, scale: globeScale }}>
          <div aria-hidden className="absolute inset-[14%] rounded-full bg-emerald-500/20 blur-3xl" />
          <Globe markers={markers} />
          {featured && (
            <motion.div
              className="absolute left-0 top-[14%] w-48 rounded-2xl border border-white/10 bg-[#070b10]/80 p-3 shadow-2xl backdrop-blur-md sm:w-52"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0, y: [0, -8, 0] }}
              transition={{ opacity: { delay: 1 }, x: { delay: 1 }, y: { duration: 5, repeat: Infinity, ease: "easeInOut" } }}
            >
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg" style={{ background: `${CATEGORIES[featured.category].color}26` }}>
                  <FeaturedIcon className="h-4 w-4" style={{ color: CATEGORIES[featured.category].color }} aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">{reportTitle(featured, lang, t.catShort, t.sev)}</p>
                  <p className="truncate text-[11px] text-zinc-400">{featured.locationName}</p>
                </div>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className="h-full rounded-full bg-emerald-400"
                  initial={{ width: 0 }}
                  animate={{ width: `${featured.trustScore}%` }}
                  transition={{ delay: 1.3, duration: 1.2 }}
                />
              </div>
              <p className="mt-1 font-mono text-[11px] text-emerald-300">
                {t.hero.trust} {featured.trustScore}/100
              </p>
            </motion.div>
          )}
          {featured && (
            <motion.div
              className="absolute bottom-[10%] right-0 w-44 rounded-2xl border border-violet-400/20 bg-[#070b10]/80 p-3 font-mono text-[10px] text-zinc-300 shadow-2xl backdrop-blur-md sm:w-48"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0, y: [0, 8, 0] }}
              transition={{ opacity: { delay: 1.2 }, x: { delay: 1.2 }, y: { duration: 6, repeat: Infinity, ease: "easeInOut" } }}
            >
              <p className="mb-1 flex items-center gap-1 font-sans text-[11px] font-semibold text-violet-300">
                <Fingerprint className="h-3.5 w-3.5" aria-hidden /> {t.hero.sha}
              </p>
              <p className="break-all leading-snug">{featured.sha256.slice(0, 40)}…</p>
            </motion.div>
          )}
        </motion.div>
      </div>
    </section>
  );
}

function reportTitle(r: EcoReport, lang: Lang, cat: Record<string, string>, sev: Record<Severity, string>) {
  return lang === "es" ? r.title : `${cat[r.category]} · ${sev[r.severity]}`;
}

function Ticker({ reports }: { reports: EcoReport[] }) {
  const { t, lang } = useLang();
  const items = [...reports, ...reports];
  return (
    <div className="relative border-y border-white/10 bg-white/[0.02] py-3">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#05070a] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#05070a] to-transparent" />
      <div className="flex overflow-hidden">
        <div className="flex shrink-0 animate-marquee gap-8 pr-8 will-change-transform">
          {items.map((r, i) => {
            const c = CATEGORIES[r.category];
            const Icon = c.icon;
            return (
              <span key={`${r.id}-${i}`} className="flex items-center gap-2 whitespace-nowrap text-sm text-zinc-300">
                <Icon className="h-4 w-4" style={{ color: c.color }} aria-hidden />
                <span className="font-medium text-white">{reportTitle(r, lang, t.catShort, t.sev)}</span>
                <span className="text-zinc-500">· {r.locationName}</span>
                <span className="font-mono text-xs text-emerald-400/80">{r.trustScore}</span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ kicker, title, text, id }: { kicker: string; title: string; text?: string; id?: string }) {
  return (
    <Reveal className="mx-auto max-w-2xl text-center">
      <p id={id} className="font-mono text-xs font-semibold uppercase tracking-[0.25em] text-emerald-400">
        {kicker}
      </p>
      <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white [text-wrap:balance] sm:text-4xl">{title}</h2>
      {text && <p className="mt-4 text-zinc-400">{text}</p>}
    </Reveal>
  );
}

function Judges() {
  const { t } = useLang();
  const icons = [Zap, MapIcon, BadgeCheck];
  return (
    <section id="judges" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-20">
      <Reveal>
        <div className="relative overflow-hidden rounded-3xl border border-emerald-400/20 bg-gradient-to-br from-emerald-400/[0.08] via-white/[0.02] to-violet-500/[0.08] p-6 sm:p-8">
          <div aria-hidden className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-emerald-400/10 blur-3xl" />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center">
            <div className="lg:w-64 lg:shrink-0">
              <p className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">
                <Timer className="h-4 w-4" aria-hidden /> {t.judges.kicker}
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">{t.judges.title}</h2>
              <p className="mt-2 text-sm text-zinc-400">{t.judges.text}</p>
            </div>
            <ol className="grid flex-1 gap-3 sm:grid-cols-3">
              {t.judges.steps.map((s, i) => {
                const Icon = icons[i];
                return (
                  <li key={s.title} className="group relative rounded-2xl border border-white/10 bg-[#05070a]/60 p-4 transition hover:-translate-y-1 hover:border-emerald-400/40">
                    <div className="flex items-center justify-between">
                      <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-400/10 text-emerald-300">
                        <Icon className="h-4 w-4" aria-hidden />
                      </span>
                      <span className="font-mono text-xs text-zinc-500">
                        {String(i + 1).padStart(2, "0")} · {s.t}
                      </span>
                    </div>
                    <h3 className="mt-3 font-semibold text-white">{s.title}</h3>
                    <p className="mt-1 text-sm text-zinc-400">{s.text}</p>
                  </li>
                );
              })}
            </ol>
          </div>
          <div className="relative mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/app?judge=1"
              className="inline-flex items-center gap-2 rounded-2xl bg-emerald-400 px-5 py-3 font-semibold text-slate-950 btn-glow hover:bg-emerald-300"
            >
              <Zap className="h-4 w-4" fill="currentColor" aria-hidden /> {t.judges.cta} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <span className="font-mono text-xs text-zinc-500">{t.hero.micro}</span>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

function Problem() {
  const { t } = useLang();
  const icons = [MessageCircleOff, ShieldQuestion, Coins];
  return (
    <section className="mx-auto max-w-6xl px-5 py-24">
      <SectionTitle kicker={t.problem.kicker} title={t.problem.title} text={t.problem.text} />
      <div className="mt-12 grid gap-4 sm:grid-cols-3">
        {t.problem.items.map((p, i) => {
          const Icon = icons[i];
          return (
            <Reveal key={p.title} delay={i * 0.1}>
              <div className="h-full rounded-3xl border border-rose-500/15 bg-gradient-to-b from-rose-500/10 to-transparent p-6">
                <Icon className="h-7 w-7 text-rose-400" aria-hidden />
                <h3 className="mt-4 text-lg font-semibold text-white">{p.title}</h3>
                <p className="mt-1 text-sm text-zinc-400">{p.text}</p>
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

function HowItWorks() {
  const { t } = useLang();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 55%"] });
  const scaleY = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const icons = [Camera, Fingerprint, ShieldCheck, Link2];

  return (
    <section id="como" className="relative mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
      <SectionTitle kicker={t.how.kicker} title={t.how.title} />
      <div ref={ref} className="relative mx-auto mt-14 max-w-2xl">
        <div className="absolute bottom-4 left-6 top-4 w-px bg-white/10" />
        <motion.div className="absolute bottom-4 left-6 top-4 w-px origin-top bg-gradient-to-b from-emerald-400 to-violet-400" style={{ scaleY }} />
        <ol className="space-y-10">
          {t.how.steps.map((s, i) => {
            const Icon = icons[i];
            return (
              <Reveal key={s.title} delay={0.05 * i}>
                <li className="relative flex gap-5">
                  <span className="relative z-10 grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-emerald-400/30 bg-[#070b10] text-emerald-300 shadow-[0_0_30px_-10px] shadow-emerald-400">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <div className="pt-1">
                    <p className="font-mono text-xs font-semibold text-zinc-500">
                      {t.how.step} {String(i + 1).padStart(2, "0")}
                    </p>
                    <h3 className="text-lg font-semibold text-white">{s.title}</h3>
                    <p className="mt-1 text-zinc-400">{s.text}</p>
                  </div>
                </li>
              </Reveal>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function LiveData({
  reports,
  stats,
  backend,
}: {
  reports: EcoReport[];
  stats: { total: number; trust: number; confirmations: number; critical: number };
  backend: string;
}) {
  const { t } = useLang();
  const values = [stats.total, stats.confirmations, stats.critical, stats.trust];
  const icons = [Radio, ShieldCheck, Activity, Sparkles];
  return (
    <section id="datos" className="relative scroll-mt-20 py-24">
      <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-transparent via-emerald-950/20 to-transparent" />
      <div className="relative mx-auto max-w-6xl px-5">
        <SectionTitle kicker={t.data.kicker} title={t.data.title} text={backend === "supabase" ? t.data.live : t.data.seed} />
        <div className="mt-12 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {t.data.kpis.map((label, i) => {
            const Icon = icons[i];
            return (
              <Reveal key={i} delay={i * 0.08}>
                <div className={`${GLASS} h-full p-5`}>
                  <Icon className="h-5 w-5 text-emerald-400" aria-hidden />
                  <p className="mt-3 font-mono text-3xl font-bold tabular-nums text-white">
                    <CountUp value={values[i]} />
                  </p>
                  <p className="text-xs text-zinc-400">{label}</p>
                </div>
              </Reveal>
            );
          })}
          <Reveal className="col-span-2 h-full md:row-span-2">
            <Card title={t.data.cards[0]}>
              <CategoryDonut reports={reports} />
            </Card>
          </Reveal>
          <Reveal className="col-span-2 h-full md:col-span-1" delay={0.1}>
            <Card title={t.data.cards[2]}>
              <TrustGauge value={stats.trust} />
            </Card>
          </Reveal>
          <Reveal className="col-span-2 h-full md:col-span-1" delay={0.15}>
            <Card title={t.data.cards[1]}>
              <SeverityBars reports={reports} />
            </Card>
          </Reveal>
          <Reveal className="col-span-2 h-full" delay={0.2}>
            <Card title={t.data.cards[3]}>
              <ActivityArea reports={reports} />
            </Card>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={`h-full ${GLASS} p-6`}>
      <p className="mb-5 text-sm font-medium text-zinc-400">{title}</p>
      {children}
    </div>
  );
}

function CopyHash({ hash }: { hash: string }) {
  const { t } = useLang();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      title={done ? t.feed.copied : t.feed.copy}
      aria-label={t.feed.copy}
      onClick={() => {
        navigator.clipboard?.writeText(hash).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
      className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/10 text-zinc-400 transition hover:border-emerald-400/50 hover:text-emerald-300"
    >
      {done ? <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
    </button>
  );
}

function ProofStatus({ r }: { r: EcoReport }) {
  const { t } = useLang();
  if (r.signature && r.explorerUrl) {
    return (
      <a
        href={r.explorerUrl}
        target="_blank"
        rel="noreferrer"
        title={r.signature}
        className="group inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-violet-400/30 bg-gradient-to-r from-violet-500/15 to-cyan-500/10 px-3 py-1 text-xs font-medium text-violet-100 transition duration-300 hover:border-violet-300/60 hover:shadow-[0_0_16px_rgba(139,92,246,0.35)]"
      >
        {t.feed.viewTx} <ArrowUpRight className="h-3.5 w-3.5 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
      </a>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-400/25 bg-amber-400/10 px-2.5 py-1 font-mono text-[11px] text-amber-200">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-300" /> {t.feed.ready}
    </span>
  );
}

function ProofFeed({ reports, backend }: { reports: EcoReport[]; backend: string }) {
  const { t } = useLang();
  const latest = useMemo(() => [...reports].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8), [reports]);
  return (
    <section id="feed" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
      <SectionTitle kicker={t.feed.kicker} title={t.feed.title} text={t.feed.text} />
      <Reveal className="mt-12">
        <div className={`overflow-hidden ${GLASS} bg-[#05080c]/80`}>
          <div className="flex flex-wrap items-center gap-3 border-b border-white/10 px-5 py-3 font-mono text-[11px] text-zinc-400">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <span className="text-emerald-300">{backend === "supabase" ? t.feed.source.supabase : t.feed.source.other}</span>
            <span className="ml-auto truncate">cluster=devnet · program={MEMO_PROGRAM_ID.slice(0, 8)}…</span>
          </div>

          <table className="hidden w-full text-left text-sm md:table">
            <thead className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
              <tr className="border-b border-white/5">
                {t.feed.cols.map((c) => (
                  <th key={c} className="px-5 py-3 font-medium">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {latest.map((r) => {
                return (
                  <tr key={r.id} className="border-b border-white/5 transition last:border-0 hover:bg-white/[0.03]">
                    <td className="px-5 py-3">
                      <span className="flex items-center gap-2">
                        <CatBadge r={r} />
                        <span className="font-mono text-[11px] text-zinc-500">{t.sev[r.severity]}</span>
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <p className="max-w-[16rem] truncate text-zinc-300">{r.locationName}</p>
                      <p className="font-mono text-[11px] text-zinc-500">
                        {r.lat.toFixed(3)}, {r.lng.toFixed(3)}
                      </p>
                    </td>
                    <td className="px-5 py-3">
                      <TrustPill score={r.trustScore} />
                    </td>
                    <td className="px-5 py-3">
                      <span className="flex items-center gap-2 font-mono text-xs text-emerald-200/90">
                        {r.sha256.slice(0, 8)}…{r.sha256.slice(-6)}
                        <CopyHash hash={r.sha256} />
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <ProofStatus r={r} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <ul className="divide-y divide-white/5 md:hidden">
            {latest.map((r) => {
              return (
                <li key={r.id} className="space-y-2 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <CatBadge r={r} />
                    <span className="font-mono text-[11px] text-zinc-500">{t.sev[r.severity]}</span>
                    <span className="ml-auto">
                      <TrustPill score={r.trustScore} />
                    </span>
                  </div>
                  <p className="truncate text-xs text-zinc-400">
                    {r.locationName} <span className="font-mono text-zinc-500">· {r.lat.toFixed(2)}, {r.lng.toFixed(2)}</span>
                  </p>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-emerald-200/90">
                      {r.sha256.slice(0, 8)}…{r.sha256.slice(-6)}
                    </span>
                    <CopyHash hash={r.sha256} />
                    <span className="ml-auto">
                      <ProofStatus r={r} />
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </Reveal>
    </section>
  );
}

function CatBadge({ r }: { r: EcoReport }) {
  const { t } = useLang();
  const c = CATEGORIES[r.category];
  const Icon = c.icon;
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium"
      style={{ color: c.color, borderColor: `${c.color}40`, background: `${c.color}14` }}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
      {t.catShort[r.category]}
    </span>
  );
}

function TrustPill({ score }: { score: number }) {
  const color = score >= 80 ? "#34d399" : score >= 55 ? "#fbbf24" : "#f43f5e";
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-1.5 w-12 overflow-hidden rounded-full bg-white/10">
        <span className="block h-full rounded-full" style={{ width: `${score}%`, background: color }} />
      </span>
      <span className="font-mono text-xs tabular-nums" style={{ color }}>
        {score}
      </span>
    </span>
  );
}

function Pilot({ reports }: { reports: EcoReport[] }) {
  const { t } = useLang();
  const country = (r: EcoReport) => /\(([A-Z]{2})\)\s*$/.exec(r.locationName)?.[1];
  const values = [
    reports.filter((r) => country(r) === "AR").length,
    new Set(reports.map((r) => r.category)).size,
    new Set(reports.map(country).filter(Boolean)).size,
  ];
  const icons = [Smartphone, Cpu, Languages];
  return (
    <section className="relative overflow-hidden py-24">
      <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-transparent via-violet-950/20 to-transparent" />
      <div className="relative mx-auto grid max-w-6xl gap-10 px-5 lg:grid-cols-2 lg:items-center">
        <div>
          <Reveal>
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.25em] text-emerald-400">{t.pilot.kicker}</p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white [text-wrap:balance] sm:text-4xl">{t.pilot.title}</h2>
            <p className="mt-4 text-zinc-400">{t.pilot.text}</p>
          </Reveal>
          <div className="mt-8 grid grid-cols-3 gap-3">
            {t.pilot.stats.map((s, i) => (
              <Reveal key={s} delay={i * 0.08}>
                <div className={`${GLASS} h-full p-4`}>
                  <p className="font-mono text-3xl font-bold text-white">
                    <CountUp value={values[i]} />
                  </p>
                  <p className="mt-1 text-[11px] leading-tight text-zinc-400">{s}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
        <div className="space-y-3">
          {t.pilot.why.map((w, i) => {
            const Icon = icons[i];
            return (
              <Reveal key={w.title} delay={i * 0.08}>
                <div className={`${GLASS} flex gap-4 p-5`}>
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <h3 className="font-semibold text-white">{w.title}</h3>
                    <p className="text-sm text-zinc-400">{w.text}</p>
                  </div>
                </div>
              </Reveal>
            );
          })}
          <Reveal delay={0.25}>
            <div className={`${GLASS} p-5`}>
              <p className="flex items-center gap-2 text-sm font-medium text-zinc-300">
                <Globe2 className="h-4 w-4 text-emerald-400" aria-hidden /> {t.pilot.regionsTitle}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {t.pilot.regions.map((r, i) => (
                  <span
                    key={r}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${
                      i === 0 ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-200" : "border-white/10 text-zinc-400"
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${i === 0 ? "animate-pulse bg-emerald-400" : "bg-slate-600"}`} />
                    {r}
                  </span>
                ))}
              </div>
              <p className="mt-3 font-mono text-[11px] text-zinc-500">
                <span className="text-emerald-300">● {t.pilot.live}</span> · ○ {t.pilot.next}
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function Showcase() {
  const { t } = useLang();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const rotateX = useTransform(scrollYProgress, [0, 0.5, 1], [28, 0, -12]);
  const rotateY = useTransform(scrollYProgress, [0, 0.5, 1], [-22, -6, 10]);
  const icons = [Activity, Volume2, Database];
  return (
    <section ref={ref} className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-24 md:grid-cols-2">
      <div style={{ perspective: 1200 }} className="mx-auto">
        <motion.div
          style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
          className="relative w-[250px] rounded-[2.5rem] border-[10px] border-[#11161d] bg-[#070b10] shadow-[0_40px_120px_-30px] shadow-emerald-500/40 sm:w-[300px]"
        >
          <div className="absolute left-1/2 top-2 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-[#05070a]" />
          <Image src="/landing/app-map.jpg" alt="EcoPulse live map" width={390} height={844} className="rounded-[1.8rem]" />
        </motion.div>
      </div>
      <div>
        <Reveal>
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.25em] text-emerald-400">{t.showcase.kicker}</p>
          <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">{t.showcase.title}</h2>
          <p className="mt-4 text-zinc-400">{t.showcase.text}</p>
        </Reveal>
        <div className="mt-8 space-y-5">
          {t.showcase.items.map((f, i) => {
            const Icon = icons[i];
            return (
              <Reveal key={f.title} delay={i * 0.1}>
                <div className="flex gap-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <h3 className="font-semibold text-white">{f.title}</h3>
                    <p className="text-sm text-zinc-400">{f.text}</p>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const STACK_COLORS = ["#a78bfa", "#fb923c", "#f472b6", "#34d399"];

function Architecture({ featured }: { featured?: EcoReport }) {
  const { t } = useLang();
  const memo = featured
    ? JSON.stringify(
        { app: "EcoPulse", id: `${featured.id.slice(0, 8)}…`, cat: featured.category, sha256: `${featured.sha256.slice(0, 16)}…`, score: featured.trustScore },
        null,
        2,
      )
    : "";
  return (
    <section id="stack" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
      <SectionTitle kicker={t.arch.kicker} title={t.arch.title} text={t.arch.text} />
      <div className="mt-12 flex items-center justify-center gap-2 sm:gap-6" style={{ perspective: 900 }}>
        {t.arch.blocks.map((b, i) => (
          <div key={b} className="flex items-center gap-2 sm:gap-6">
            <div className="cube" style={{ animationDelay: `${-i * 1.5}s` }}>
              {["front", "back", "right", "left", "top", "bottom"].map((f) => (
                <div key={f} className={`cube-face cube-${f}`}>
                  {f === "front" || f === "back" ? b : ""}
                </div>
              ))}
            </div>
            {i < t.arch.blocks.length - 1 && (
              <motion.span
                aria-hidden
                className="h-px w-2 bg-emerald-400 sm:w-6"
                animate={{ opacity: [0.2, 1, 0.2] }}
                transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.4 }}
              />
            )}
          </div>
        ))}
      </div>

      <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {t.arch.stack.map((s, i) => (
          <Reveal key={s.name} delay={i * 0.08} className={`h-full ${i === 0 || i === 3 ? "lg:col-span-2" : ""}`}>
            <TiltCard className="!border-white/[0.08] !bg-white/[0.03] transition-colors duration-300 hover:!border-emerald-500/40">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-widest" style={{ color: STACK_COLORS[i] }}>
                {String(i + 1).padStart(2, "0")} · {s.role}
              </span>
              <h3 className="mt-2 font-display text-xl font-bold text-white">{s.name}</h3>
              <p className="mt-3 text-sm text-zinc-400">{s.text}</p>
            </TiltCard>
          </Reveal>
        ))}
      </div>

      <Reveal className="mx-auto mt-10 max-w-2xl">
        <div className="overflow-hidden rounded-3xl border border-violet-400/20 bg-[#05080c]/90 shadow-2xl">
          <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3 text-xs text-zinc-400">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
            <span className="ml-2 truncate font-mono">
              {t.feed.memo} · {MEMO_PROGRAM_ID.slice(0, 8)}…
            </span>
          </div>
          <pre className="overflow-x-auto p-5 font-mono text-sm leading-relaxed text-emerald-200">{memo}</pre>
          <div className="flex flex-wrap items-center gap-3 border-t border-white/10 px-5 py-4 text-sm">
            <Coins className="h-4 w-4 text-amber-300" aria-hidden />
            <span className="text-zinc-300">
              + <span className="font-mono">{REWARD_SOL}</span> {t.feed.reward}
            </span>
            <a
              href={explorerAddressUrl(TREASURY_PUBLIC_KEY)}
              target="_blank"
              rel="noreferrer"
              className="ml-auto inline-flex items-center gap-1 text-violet-300 hover:text-violet-200"
            >
              {t.feed.treasury} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </a>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

function FinalCta() {
  const { t } = useLang();
  return (
    <section className="relative overflow-hidden px-5 py-24">
      <Aurora />
      <Reveal className="relative mx-auto max-w-3xl text-center">
        <h2 className="font-display text-3xl font-bold tracking-tight text-white [text-wrap:balance] sm:text-5xl">
          {t.final.a}
          <br />
          <span className="landing-gradient-text">{t.final.b}</span>
        </h2>
        <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/app?judge=1"
            className="inline-flex items-center gap-2 rounded-2xl bg-emerald-400 px-6 py-3.5 font-semibold text-slate-950 btn-glow hover:bg-emerald-300"
          >
            <Zap className="h-5 w-5" fill="currentColor" aria-hidden /> {t.hero.primary}
          </Link>
          <Link
            href="/app"
            className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.03] px-6 py-3.5 font-semibold text-white transition hover:bg-white/[0.07]"
          >
            <MapIcon className="h-5 w-5" aria-hidden /> {t.final.map}
          </Link>
        </div>
        <p className="mt-3 font-mono text-[11px] text-zinc-500">{t.hero.micro}</p>
      </Reveal>
    </section>
  );
}

function useDevnetSlot() {
  const [state, setState] = useState<{ status: "checking" | "online" | "offline"; slot?: number }>({ status: "checking" });
  useEffect(() => {
    let alive = true;
    const ping = () =>
      fetch(SOLANA_RPC_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getSlot" }),
      })
        .then((r) => r.json())
        .then((j) => alive && setState(typeof j?.result === "number" ? { status: "online", slot: j.result } : { status: "offline" }))
        .catch(() => alive && setState({ status: "offline" }));
    ping();
    const id = setInterval(ping, 20000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);
  return state;
}

function Footer() {
  const { t } = useLang();
  const net = useDevnetSlot();
  const dot = net.status === "online" ? "bg-emerald-400" : net.status === "offline" ? "bg-rose-500" : "bg-amber-400";
  const links: [string, string, boolean][] = [
    ["/app", t.footer.app, false],
    ["/app?judge=1", t.footer.judge, false],
    [REPO, t.footer.code, true],
  ];
  return (
    <footer className="border-t border-white/10 bg-[#020304]">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-zinc-400">{t.footer.tagline}</p>
          <p className="mt-4 text-xs text-zinc-500">{t.footer.built}</p>
          <p className="text-xs text-zinc-500">{t.footer.event}</p>
        </div>
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-500">{t.footer.network}</p>
          <a
            href={explorerAddressUrl(TREASURY_PUBLIC_KEY)}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-zinc-300 hover:border-white/20"
          >
            <span className="relative flex h-2 w-2">
              {net.status === "online" && <span className={`absolute inline-flex h-full w-full animate-ping rounded-full ${dot} opacity-75`} />}
              <span className={`relative inline-flex h-2 w-2 rounded-full ${dot}`} />
            </span>
            {t.footer[net.status]}
          </a>
          {net.slot && (
            <p className="mt-2 font-mono text-[11px] text-zinc-500">
              {t.footer.slot} #{net.slot.toLocaleString("en-US")}
            </p>
          )}
          <p className="mt-1 truncate font-mono text-[11px] text-zinc-600">treasury {TREASURY_PUBLIC_KEY.slice(0, 4)}…{TREASURY_PUBLIC_KEY.slice(-4)}</p>
        </div>
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-500">{t.footer.product}</p>
          <ul className="mt-3 space-y-2 text-sm">
            {links.map(([href, label, ext]) => (
              <li key={href}>
                {ext ? (
                  <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-white">
                    <Github className="h-4 w-4" aria-hidden /> {label}
                  </a>
                ) : (
                  <Link href={href} className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-white">
                    {href.includes("judge") ? <Zap className="h-4 w-4" aria-hidden /> : <MapIcon className="h-4 w-4" aria-hidden />} {label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/5 py-4 text-center font-mono text-[11px] text-zinc-600">
        © 2026 EcoPulse · Solana Devnet
      </div>
    </footer>
  );
}
