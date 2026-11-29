"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import {
  Activity,
  ArrowRight,
  Camera,
  Coins,
  Database,
  Fingerprint,
  Github,
  Link2,
  MessageCircleOff,
  Radio,
  ShieldCheck,
  ShieldQuestion,
  Sparkles,
  Volume2,
  Zap,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CATEGORIES } from "@/lib/categories";
import { explorerAddressUrl, REWARD_SOL, TREASURY_PUBLIC_KEY } from "@/lib/config";
import { buildSeedReports } from "@/lib/seed";
import type { EcoReport, Severity } from "@/lib/types";
import { ActivityArea, CategoryDonut, SeverityBars, TrustGauge } from "./Charts";
import { Globe, type GlobeMarker } from "./Globe";
import { CountUp, Reveal, TiltCard } from "./motion";

const REPO = "https://github.com/solsalasdata-arch/ecopulse-solana";
const MARKER_SIZE: Record<Severity, number> = { low: 0.035, medium: 0.05, high: 0.065, critical: 0.085 };

const STEPS = [
  { icon: Camera, title: "Foto + GPS", text: "Sacás una foto del evento. La app toma la ubicación o la elegís en el mapa." },
  { icon: Fingerprint, title: "Huella SHA-256", text: "El celular calcula el hash de la imagen: cualquier edición posterior se detecta." },
  { icon: ShieldCheck, title: "Verificación", text: "Firecrawl busca alertas oficiales y medios locales de la zona y asigna un Trust Score." },
  { icon: Link2, title: "Prueba en Solana", text: `El hash queda en un SPL Memo en Devnet y quien reporta recibe ${REWARD_SOL} SOL.` },
];

const PROBLEMS = [
  { icon: MessageCircleOff, title: "Disperso", text: "Los avisos quedan perdidos en WhatsApp y redes sociales." },
  { icon: ShieldQuestion, title: "Sin verificar", text: "Nadie puede saber si una foto es real, de dónde es ni cuándo se tomó." },
  { icon: Coins, title: "Sin incentivo", text: "Quien avisa primero no recibe nada a cambio de su tiempo." },
];

const STACK = [
  { name: "Solana", role: "Confianza", text: "SPL Memo + transferencia estándar en Devnet. Sin contratos: todo auditable en Explorer.", color: "#a78bfa" },
  { name: "Firecrawl", role: "Verificación", text: "Búsqueda en paralelo de fuentes oficiales y medios locales, con timeout de 6 s.", color: "#fb923c" },
  { name: "ElevenLabs", role: "Accesibilidad", text: "Briefing de seguridad hablado en español con eleven_multilingual_v2.", color: "#f472b6" },
  { name: "Supabase", role: "Tiempo real", text: "Postgres, Storage para las fotos y Realtime: el mapa se actualiza solo.", color: "#34d399" },
];

export function Landing() {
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

  const markers = useMemo(() => [...reports].sort((a, b) => b.trustScore - a.trustScore).map((r) => ({ lat: r.lat, lng: r.lng, size: MARKER_SIZE[r.severity], color: CATEGORIES[r.category].color })), [reports]);
  const featured = useMemo(() => [...reports].sort((a, b) => b.trustScore - a.trustScore)[0], [reports]);

  return (
    <div className="relative overflow-x-hidden bg-slate-950 text-slate-100">
      <Nav />
      <Hero markers={markers} featured={featured} />
      <Ticker reports={reports} />
      <Problem />
      <HowItWorks />
      <LiveData reports={reports} stats={stats} backend={backend} />
      <Showcase />
      <Proof featured={featured} />
      <Stack />
      <FinalCta />
    </div>
  );
}

function Nav() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/5 bg-slate-950/60 backdrop-blur-xl">
      <nav className="mx-auto flex max-w-6xl items-center gap-6 px-5 py-3">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
          <Image src="/icons/icon-192.png" alt="" width={28} height={28} className="rounded-lg" />
          <span>
            Eco<span className="text-emerald-400">Pulse</span>
          </span>
        </Link>
        <div className="hidden gap-6 text-sm text-slate-400 md:flex">
          <a href="#como" className="hover:text-white">Cómo funciona</a>
          <a href="#datos" className="hover:text-white">Datos en vivo</a>
          <a href="#prueba" className="hover:text-white">Prueba on-chain</a>
          <a href="#stack" className="hover:text-white">Tecnología</a>
        </div>
        <Link
          href="/app"
          className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300"
        >
          Abrir app <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </nav>
    </header>
  );
}

function Aurora() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <motion.div
        className="absolute -left-32 top-10 h-[28rem] w-[28rem] rounded-full bg-emerald-500/20 blur-[110px]"
        animate={{ x: [0, 80, 0], y: [0, 40, 0] }}
        transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute right-0 top-40 h-[24rem] w-[24rem] rounded-full bg-sky-500/15 blur-[110px]"
        animate={{ x: [0, -60, 0], y: [0, 60, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute bottom-0 left-1/3 h-[20rem] w-[20rem] rounded-full bg-rose-500/10 blur-[110px]"
        animate={{ x: [0, 50, 0], y: [0, -40, 0] }}
        transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
      />
      <div className="landing-grid absolute inset-0" />
    </div>
  );
}

function Hero({ markers, featured }: { markers: GlobeMarker[]; featured?: EcoReport }) {
  const words = ["Cada", "celular,", "un", "sensor", "ambiental", "verificable."];
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const globeY = useTransform(scrollYProgress, [0, 1], [0, 140]);
  const globeScale = useTransform(scrollYProgress, [0, 1], [1, 0.85]);
  const FeaturedIcon = featured ? CATEGORIES[featured.category].icon : Activity;

  return (
    <section ref={ref} className="relative min-h-[100svh] overflow-hidden pb-16 pt-24">
      <Aurora />
      <div className="relative mx-auto grid max-w-6xl items-center gap-6 px-5 md:grid-cols-[1.05fr_1fr] md:gap-10">
        <div className="pt-6 md:pt-16">
          <motion.a
            href={explorerAddressUrl(TREASURY_PUBLIC_KEY)}
            target="_blank"
            rel="noreferrer"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-300"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            Solana Devnet Live · Dev3pack Global Hackathon
          </motion.a>

          <h1 className="mt-5 text-[2.6rem] font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
            {words.map((w, i) => (
              <motion.span
                key={w}
                className={`mr-[0.25em] inline-block ${i >= 3 ? "landing-gradient-text" : ""}`}
                initial={{ opacity: 0, y: 30, rotateX: -60 }}
                animate={{ opacity: 1, y: 0, rotateX: 0 }}
                transition={{ duration: 0.7, delay: 0.1 + i * 0.08, ease: [0.2, 0.8, 0.2, 1] }}
              >
                {w}
              </motion.span>
            ))}
          </h1>

          <motion.p
            className="mt-5 max-w-xl text-lg text-slate-300"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.7 }}
          >
            EcoPulse es una red DePIN ciudadana: los vecinos reportan incendios, heladas, sequías y aludes con foto y GPS, la
            evidencia se verifica con fuentes oficiales y queda registrada en Solana.
          </motion.p>

          <motion.div
            className="mt-8 flex flex-wrap gap-3"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.85 }}
          >
            <Link
              href="/app?judge=1"
              className="group inline-flex items-center gap-2 rounded-2xl bg-emerald-400 px-6 py-3.5 font-semibold text-slate-950 shadow-[0_0_40px_-8px] shadow-emerald-400/70 transition hover:bg-emerald-300"
            >
              <Zap className="h-5 w-5" fill="currentColor" aria-hidden /> Probar con Judge Mode
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden />
            </Link>
            <a
              href={REPO}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-6 py-3.5 font-semibold text-white transition hover:bg-white/10"
            >
              <Github className="h-5 w-5" aria-hidden /> Código
            </a>
          </motion.div>
          <p className="mt-3 text-xs text-slate-500">Judge Mode crea una Demo Wallet de Devnet en un toque, sin instalar nada.</p>
        </div>

        <motion.div className="relative mx-auto w-full max-w-[34rem]" style={{ y: globeY, scale: globeScale }}>
          <div aria-hidden className="absolute inset-[12%] rounded-full bg-emerald-500/20 blur-3xl" />
          <Globe markers={markers} />
          {featured && (
            <motion.div
              className="absolute left-0 top-[18%] w-52 rounded-2xl border border-white/10 bg-slate-900/80 p-3 shadow-2xl backdrop-blur-md"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0, y: [0, -8, 0] }}
              transition={{ opacity: { delay: 1.1 }, x: { delay: 1.1 }, y: { duration: 5, repeat: Infinity, ease: "easeInOut" } }}
            >
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg" style={{ background: `${CATEGORIES[featured.category].color}26` }}>
                  <FeaturedIcon className="h-4 w-4" style={{ color: CATEGORIES[featured.category].color }} aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">{featured.title}</p>
                  <p className="truncate text-[11px] text-slate-400">{featured.locationName}</p>
                </div>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-800">
                <motion.div
                  className="h-full rounded-full bg-emerald-400"
                  initial={{ width: 0 }}
                  animate={{ width: `${featured.trustScore}%` }}
                  transition={{ delay: 1.4, duration: 1.2 }}
                />
              </div>
              <p className="mt-1 text-[11px] text-emerald-300">Trust Score {featured.trustScore}/100</p>
            </motion.div>
          )}
          {featured && (
            <motion.div
              className="absolute bottom-[14%] right-0 w-48 rounded-2xl border border-violet-400/20 bg-slate-900/80 p-3 font-mono text-[10px] text-slate-300 shadow-2xl backdrop-blur-md"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0, y: [0, 8, 0] }}
              transition={{ opacity: { delay: 1.3 }, x: { delay: 1.3 }, y: { duration: 6, repeat: Infinity, ease: "easeInOut" } }}
            >
              <p className="mb-1 flex items-center gap-1 font-sans text-[11px] font-semibold text-violet-300">
                <Fingerprint className="h-3.5 w-3.5" aria-hidden /> Huella SHA-256
              </p>
              <p className="break-all leading-snug">{featured.sha256.slice(0, 40)}…</p>
            </motion.div>
          )}
        </motion.div>
      </div>
    </section>
  );
}

function Ticker({ reports }: { reports: EcoReport[] }) {
  const items = [...reports, ...reports];
  return (
    <div className="relative border-y border-white/5 bg-slate-900/40 py-3">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-slate-950 to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-slate-950 to-transparent" />
      <div className="flex overflow-hidden">
        <div className="flex shrink-0 animate-marquee gap-8 pr-8">
          {items.map((r, i) => {
            const c = CATEGORIES[r.category];
            const Icon = c.icon;
            return (
              <span key={`${r.id}-${i}`} className="flex items-center gap-2 whitespace-nowrap text-sm text-slate-300">
                <Icon className="h-4 w-4" style={{ color: c.color }} aria-hidden />
                <span className="font-medium text-white">{r.title}</span>
                <span className="text-slate-500">· {r.locationName}</span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ kicker, title, text }: { kicker: string; title: string; text?: string }) {
  return (
    <Reveal className="mx-auto max-w-2xl text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-emerald-400">{kicker}</p>
      <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">{title}</h2>
      {text && <p className="mt-4 text-slate-400">{text}</p>}
    </Reveal>
  );
}

function Problem() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-24">
      <SectionTitle
        kicker="El problema"
        title="Los desastres llegan antes que los datos"
        text="En el Norte argentino y los Andes, los primeros en ver un incendio o un alud son los vecinos. Pero esa información se pierde."
      />
      <div className="mt-12 grid gap-4 sm:grid-cols-3">
        {PROBLEMS.map((p, i) => (
          <Reveal key={p.title} delay={i * 0.1}>
            <div className="h-full rounded-3xl border border-rose-500/15 bg-gradient-to-b from-rose-500/10 to-transparent p-6">
              <p.icon className="h-7 w-7 text-rose-400" aria-hidden />
              <h3 className="mt-4 text-lg font-semibold text-white">{p.title}</h3>
              <p className="mt-1 text-sm text-slate-400">{p.text}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function HowItWorks() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 55%"] });
  const scaleY = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <section id="como" className="relative mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
      <SectionTitle kicker="La solución" title="De la foto a la prueba en 30 segundos" />
      <div ref={ref} className="relative mx-auto mt-14 max-w-2xl">
        <div className="absolute bottom-4 left-6 top-4 w-px bg-slate-800" />
        <motion.div className="absolute bottom-4 left-6 top-4 w-px origin-top bg-gradient-to-b from-emerald-400 to-violet-400" style={{ scaleY }} />
        <ol className="space-y-10">
          {STEPS.map((s, i) => (
            <Reveal key={s.title} delay={0.05 * i}>
              <li className="relative flex gap-5">
                <span className="relative z-10 grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-emerald-400/30 bg-slate-900 text-emerald-300 shadow-[0_0_30px_-10px] shadow-emerald-400">
                  <s.icon className="h-5 w-5" aria-hidden />
                </span>
                <div className="pt-1">
                  <p className="text-xs font-semibold text-slate-500">PASO {i + 1}</p>
                  <h3 className="text-lg font-semibold text-white">{s.title}</h3>
                  <p className="mt-1 text-slate-400">{s.text}</p>
                </div>
              </li>
            </Reveal>
          ))}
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
  const kpis = [
    { label: "Eventos reportados", value: stats.total, icon: Radio },
    { label: "Confirmaciones vecinales", value: stats.confirmations, icon: ShieldCheck },
    { label: "Alertas alta o crítica", value: stats.critical, icon: Activity },
    { label: "Trust Score promedio", value: stats.trust, icon: Sparkles },
  ];
  return (
    <section id="datos" className="relative scroll-mt-20 py-24">
      <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-transparent via-emerald-950/20 to-transparent" />
      <div className="relative mx-auto max-w-6xl px-5">
        <SectionTitle
          kicker="Datos en vivo"
          title="Un dataset ambiental abierto"
          text={
            backend === "supabase"
              ? "Estos gráficos se calculan ahora mismo con los reportes guardados en Supabase."
              : "Estos gráficos se calculan con los reportes de la red."
          }
        />
        <div className="mt-12 grid grid-cols-2 gap-3 md:grid-cols-4">
          {kpis.map((k, i) => (
            <Reveal key={k.label} delay={i * 0.08}>
              <div className="rounded-3xl border border-white/10 bg-slate-900/60 p-5">
                <k.icon className="h-5 w-5 text-emerald-400" aria-hidden />
                <p className="mt-3 text-3xl font-bold text-white">
                  <CountUp value={k.value} />
                </p>
                <p className="text-xs text-slate-400">{k.label}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Reveal>
            <Card title="Eventos por categoría">
              <CategoryDonut reports={reports} />
            </Card>
          </Reveal>
          <Reveal delay={0.1}>
            <Card title="Eventos por severidad">
              <SeverityBars reports={reports} />
            </Card>
          </Reveal>
          <Reveal>
            <Card title="Confianza de la red">
              <TrustGauge value={stats.trust} />
            </Card>
          </Reveal>
          <Reveal delay={0.1}>
            <Card title="Reportes acumulados">
              <ActivityArea reports={reports} />
            </Card>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="h-full rounded-3xl border border-white/10 bg-slate-900/60 p-6 backdrop-blur">
      <p className="mb-5 text-sm font-medium text-slate-400">{title}</p>
      {children}
    </div>
  );
}

function Showcase() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const rotateX = useTransform(scrollYProgress, [0, 0.5, 1], [28, 0, -12]);
  const rotateY = useTransform(scrollYProgress, [0, 0.5, 1], [-22, -6, 10]);
  const features = [
    { icon: Activity, title: "Mapa en vivo", text: "Vista oscura o satelital. Los reportes nuevos aparecen sin recargar." },
    { icon: Volume2, title: "Briefing hablado", text: "Una voz resume las 3 alertas más graves de tu zona en 45 palabras." },
    { icon: Database, title: "Exportá los datos", text: "Descargá todo el dataset en GeoJSON o CSV desde la pestaña Impacto." },
  ];
  return (
    <section ref={ref} className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-24 md:grid-cols-2">
      <div style={{ perspective: 1200 }} className="mx-auto">
        <motion.div
          style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
          className="relative w-[260px] rounded-[2.5rem] border-[10px] border-slate-800 bg-slate-900 shadow-[0_40px_120px_-30px] shadow-emerald-500/40 sm:w-[300px]"
        >
          <div className="absolute left-1/2 top-2 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-slate-950" />
          <Image
            src="/landing/app-map.jpg"
            alt="Pantalla del mapa de EcoPulse con los eventos reportados"
            width={390}
            height={844}
            className="rounded-[1.8rem]"
            priority={false}
          />
        </motion.div>
      </div>
      <div>
        <Reveal>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-emerald-400">La app</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">Una PWA que entra en cualquier celular</h2>
          <p className="mt-4 text-slate-400">Se instala desde el navegador, funciona con mala señal y no pide crear cuentas.</p>
        </Reveal>
        <div className="mt-8 space-y-5">
          {features.map((f, i) => (
            <Reveal key={f.title} delay={i * 0.1}>
              <div className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300">
                  <f.icon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <h3 className="font-semibold text-white">{f.title}</h3>
                  <p className="text-sm text-slate-400">{f.text}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Proof({ featured }: { featured?: EcoReport }) {
  const memo = featured
    ? JSON.stringify(
        { app: "EcoPulse", id: `${featured.id.slice(0, 8)}…`, cat: featured.category, sha256: `${featured.sha256.slice(0, 16)}…`, score: featured.trustScore },
        null,
        2,
      )
    : "";
  const blocks = ["Foto", "SHA-256", "Memo"];
  return (
    <section id="prueba" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
      <SectionTitle
        kicker="Prueba on-chain"
        title="Cada reporte deja una huella imborrable"
        text="Sin contratos en Rust: una transacción estándar con el SPL Memo Program que cualquiera puede revisar en Solana Explorer."
      />
      <div className="mt-14 grid items-center gap-12 md:grid-cols-2">
        <div className="flex h-72 items-center justify-center gap-6" style={{ perspective: 900 }}>
          {blocks.map((b, i) => (
            <div key={b} className="flex items-center gap-6">
              <div className="cube" style={{ animationDelay: `${-i * 2}s` }}>
                {["front", "back", "right", "left", "top", "bottom"].map((f) => (
                  <div key={f} className={`cube-face cube-${f}`}>
                    {f === "front" || f === "back" ? b : ""}
                  </div>
                ))}
              </div>
              {i < blocks.length - 1 && (
                <motion.span
                  aria-hidden
                  className="h-px w-6 bg-emerald-400"
                  animate={{ opacity: [0.2, 1, 0.2] }}
                  transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.4 }}
                />
              )}
            </div>
          ))}
        </div>
        <Reveal>
          <div className="overflow-hidden rounded-3xl border border-violet-400/20 bg-slate-900/80 shadow-2xl">
            <div className="flex items-center gap-2 border-b border-white/5 px-4 py-3 text-xs text-slate-400">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500/70" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
              <span className="ml-2 font-mono">SPL Memo · MemoSq4g…cHr</span>
            </div>
            <pre className="overflow-x-auto p-5 font-mono text-sm leading-relaxed text-emerald-200">{memo}</pre>
            <div className="flex flex-wrap items-center gap-3 border-t border-white/5 px-5 py-4 text-sm">
              <Coins className="h-4 w-4 text-amber-300" aria-hidden />
              <span className="text-slate-300">+ {REWARD_SOL} SOL de recompensa al reportero</span>
              <a
                href={explorerAddressUrl(TREASURY_PUBLIC_KEY)}
                target="_blank"
                rel="noreferrer"
                className="ml-auto inline-flex items-center gap-1 text-violet-300 hover:text-violet-200"
              >
                Treasury en Explorer <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </a>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Stack() {
  return (
    <section id="stack" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
      <SectionTitle kicker="Tecnología" title="Cuatro piezas, una red confiable" />
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STACK.map((s, i) => (
          <Reveal key={s.name} delay={i * 0.08} className="h-full">
            <TiltCard>
              <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: s.color }}>
                {s.role}
              </span>
              <h3 className="mt-2 text-2xl font-bold text-white">{s.name}</h3>
              <p className="mt-3 text-sm text-slate-400">{s.text}</p>
            </TiltCard>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="relative overflow-hidden px-5 pb-16 pt-24">
      <Aurora />
      <Reveal className="relative mx-auto max-w-3xl text-center">
        <h2 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
          Cada reporte es una prueba.
          <br />
          <span className="landing-gradient-text">Cada prueba, una alerta temprana.</span>
        </h2>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link
            href="/app?judge=1"
            className="inline-flex items-center gap-2 rounded-2xl bg-emerald-400 px-6 py-3.5 font-semibold text-slate-950 transition hover:bg-emerald-300"
          >
            <Zap className="h-5 w-5" fill="currentColor" aria-hidden /> Probar con Judge Mode
          </Link>
          <Link
            href="/app"
            className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-6 py-3.5 font-semibold text-white transition hover:bg-white/10"
          >
            Ver el mapa <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </Reveal>
      <footer className="relative mx-auto mt-20 flex max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-6 text-xs text-slate-500">
        <span>EcoPulse · Sol Brenda Salas · Jujuy, Argentina</span>
        <a href={REPO} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-slate-300">
          <Github className="h-3.5 w-3.5" aria-hidden /> solsalasdata-arch/ecopulse-solana
        </a>
      </footer>
    </section>
  );
}
