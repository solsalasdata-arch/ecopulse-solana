"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Category, Severity } from "@/lib/types";

export type Lang = "en" | "es";

const en = {
  nav: { judges: "For judges", how: "How it works", data: "Live data", feed: "Proof feed", arch: "Architecture", openApp: "Open app" },
  cat: { fire: "Wildfire / Heat", frost: "Frost", drought: "Drought / Wetland", flood: "Flood / Mudslide" } as Record<Category, string>,
  catShort: { fire: "Wildfire", frost: "Frost", drought: "Drought", flood: "Flood" } as Record<Category, string>,
  sev: { low: "Low", medium: "Medium", high: "High", critical: "Critical" } as Record<Severity, string>,
  hero: {
    badge: ["Live on Solana Devnet", "Dev3pack × Solana University Hackathon", "Argentina Build Station"],
    titleA: "Every phone,",
    titleB: "a verifiable climate sensor.",
    subtitle:
      "Citizen DePIN for climate disasters: neighbors capture photo evidence, AI cross-checks it with official sources and its fingerprint is anchored immutably on Solana.",
    primary: "Try Judge Mode (1-Click Demo)",
    micro: "Pre-loaded Demo Wallet • No setup required",
    secondary: "Open Live Map",
    repo: "View source on GitHub",
    trust: "Trust Score",
    sha: "SHA-256 fingerprint",
  },
  judges: {
    kicker: "For judges",
    title: "Test in 60 seconds",
    text: "No wallet, no install, no sign-up. Everything runs on Solana Devnet.",
    steps: [
      { t: "0:00", title: "Enter with 1 click", text: "Judge Mode opens the app with a Demo Wallet already created." },
      { t: "0:15", title: "Explore or report", text: "Open real geolocated reports on the map, or create one with a photo and listen to the voice briefing." },
      { t: "0:40", title: "Verify the evidence", text: "Check the cross-check with official sources, the SHA-256 hash and its proof on Solana Devnet." },
    ],
    cta: "Start Judge Mode",
  },
  problem: {
    kicker: "The problem",
    title: "Disasters arrive before the data",
    text: "In the Andes, neighbors are the first to see a wildfire or a mudslide. But that information gets lost.",
    items: [
      { title: "Scattered", text: "Warnings get lost in WhatsApp groups and social media." },
      { title: "Unverified", text: "No one can tell if a photo is real, where it was taken or when." },
      { title: "No incentive", text: "Whoever warns first gets nothing for their time." },
    ],
  },
  how: {
    kicker: "The solution",
    title: "From photo to proof in 30 seconds",
    step: "STEP",
    steps: [
      { title: "Photo + GPS", text: "Take a photo of the event. The app grabs your location, or you pick it on the map." },
      { title: "SHA-256 fingerprint", text: "The phone hashes the image: any later edit becomes detectable." },
      { title: "AI verification", text: "Firecrawl searches official alerts and local media for that area and assigns a Trust Score." },
      { title: "Proof on Solana", text: "The hash goes into an SPL Memo on Devnet and the reporter receives 0.005 SOL." },
    ],
  },
  data: {
    kicker: "Live data",
    title: "An open environmental dataset",
    live: "These charts are computed right now from the reports stored in Supabase.",
    seed: "These charts are computed from the network's reports.",
    kpis: ["Reported events", "Neighbor confirmations", "High or critical alerts", "Average Trust Score"],
    cards: ["Events by category", "Events by severity", "Network trust", "Cumulative reports"],
    gauge: "Average Trust Score",
    catTip: (n: number, l: string) => `${l}: ${n} report${n === 1 ? "" : "s"}`,
    sevTip: (n: number, l: string) => `${l} severity: ${n} report${n === 1 ? "" : "s"}`,
    areaTip: (n: number) => `${n} reports accumulated`,
  },
  feed: {
    kicker: "Verifiable proof feed",
    title: "Every report, auditable",
    text: "The latest reports from the network, with their evidence fingerprint and on-chain status.",
    source: { supabase: "LIVE · SUPABASE", other: "NETWORK DATA" },
    cols: ["Event", "Location", "Trust", "SHA-256", "Proof"],
    copy: "Copy hash",
    copied: "Copied",
    viewTx: "View on Solana",
    ready: "Ready to anchor",
    memo: "SPL Memo payload",
    reward: "SOL reward to the reporter",
    treasury: "Treasury on Explorer",
  },
  pilot: {
    kicker: "Local pilot → Global DePIN scale",
    title: "Piloted in the Andes. Built for every climate-vulnerable region.",
    text: "Today's dataset comes from Jujuy and Northern Argentina: Yungas wildfires, Puna frosts, wetland droughts and Quebrada mudslides — places where neighbors see it first.",
    stats: ["pilot reports in Argentina", "hazard types covered", "countries with reports"],
    why: [
      { title: "Zero hardware", text: "Every smartphone is a node. No sensors to buy, install or maintain." },
      { title: "Fractions of a cent per proof", text: "One Solana transaction per report: costs grow with reports, not with infrastructure." },
      { title: "Region and language agnostic", text: "Firecrawl searches each area's own official sources and ElevenLabs speaks 29 languages." },
    ],
    regionsTitle: "Same architecture, any region",
    live: "Live pilot",
    next: "Ready to replicate",
    regions: ["Andes · Argentina", "Amazon & Pantanal", "Sahel", "Southeast Asia", "Mediterranean", "Himalaya"],
  },
  showcase: {
    kicker: "The app",
    title: "A PWA that runs on any phone",
    text: "Installs from the browser, works on a weak signal and needs no account.",
    items: [
      { title: "Live map", text: "Dark or satellite view. New reports appear without reloading." },
      { title: "Spoken briefing", text: "A voice summarizes the 3 most severe alerts in your area in 45 words." },
      { title: "Export the data", text: "Download the full dataset as GeoJSON or CSV from the Impact tab." },
    ],
  },
  arch: {
    kicker: "Architecture",
    title: "Photo → SHA-256 → Firecrawl → Solana",
    text: "No Rust contracts: standard transactions with the SPL Memo Program that anyone can audit on Solana Explorer.",
    blocks: ["Photo", "SHA-256", "Firecrawl", "Memo"],
    stack: [
      { name: "Solana Devnet", role: "Trust layer", text: "SPL Memo makes every evidence hash immutable, and 0.005 SOL micro-rewards incentivize truthful reports." },
      { name: "Firecrawl", role: "Verification", text: "Automatic cross-check against official sources and local media for each report's area." },
      { name: "ElevenLabs", role: "Accessibility", text: "Accessible voice alerts: a 45-word spoken safety briefing of the most severe events." },
      { name: "Supabase Realtime + PWA", role: "Live & mobile-first", text: "Live map that updates without reloading, photo storage, and an installable mobile-first app." },
    ],
  },
  final: {
    a: "Every report is a proof.",
    b: "Every proof, an early warning.",
    map: "Open Live Map",
  },
  footer: {
    tagline: "Citizen DePIN for verified climate alerts.",
    network: "Network",
    online: "Solana Devnet · online",
    checking: "Solana Devnet · checking…",
    offline: "Solana Devnet · unreachable",
    slot: "slot",
    product: "Product",
    app: "Live app",
    judge: "Judge Mode",
    code: "Source code",
    built: "Built in Jujuy Build Station, Argentina",
    event: "Dev3pack × Solana University Global Hackathon",
  },
};

export type Dict = typeof en;

const es: Dict = {
  nav: { judges: "Para jueces", how: "Cómo funciona", data: "Datos en vivo", feed: "Pruebas", arch: "Arquitectura", openApp: "Abrir app" },
  cat: { fire: "Incendio / Calor", frost: "Helada", drought: "Sequía / Humedal", flood: "Inundación / Alud" },
  catShort: { fire: "Incendio", frost: "Helada", drought: "Sequía", flood: "Inundación" },
  sev: { low: "Baja", medium: "Media", high: "Alta", critical: "Crítica" },
  hero: {
    badge: ["En vivo en Solana Devnet", "Dev3pack × Solana University Hackathon", "Argentina Build Station"],
    titleA: "Cada celular,",
    titleB: "un sensor climático verificable.",
    subtitle:
      "DePIN ciudadana para desastres climáticos: los vecinos capturan evidencia con foto, la IA la contrasta con fuentes oficiales y su huella queda anclada de forma inmutable en Solana.",
    primary: "Probar Judge Mode (demo 1 clic)",
    micro: "Demo Wallet precargada • Sin configuración",
    secondary: "Abrir mapa en vivo",
    repo: "Ver código en GitHub",
    trust: "Trust Score",
    sha: "Huella SHA-256",
  },
  judges: {
    kicker: "Para jueces",
    title: "Probalo en 60 segundos",
    text: "Sin wallet, sin instalar nada y sin registrarte. Todo corre en Solana Devnet.",
    steps: [
      { t: "0:00", title: "Entrá con 1 clic", text: "Judge Mode abre la app con una Demo Wallet ya creada." },
      { t: "0:15", title: "Explorá o reportá", text: "Abrí reportes reales geolocalizados en el mapa, o creá uno con foto y escuchá el briefing por voz." },
      { t: "0:40", title: "Verificá la evidencia", text: "Mirá el cruce con fuentes oficiales, el hash SHA-256 y su prueba en Solana Devnet." },
    ],
    cta: "Iniciar Judge Mode",
  },
  problem: {
    kicker: "El problema",
    title: "Los desastres llegan antes que los datos",
    text: "En los Andes, los primeros en ver un incendio o un alud son los vecinos. Pero esa información se pierde.",
    items: [
      { title: "Disperso", text: "Los avisos quedan perdidos en WhatsApp y redes sociales." },
      { title: "Sin verificar", text: "Nadie puede saber si una foto es real, de dónde es ni cuándo se tomó." },
      { title: "Sin incentivo", text: "Quien avisa primero no recibe nada a cambio de su tiempo." },
    ],
  },
  how: {
    kicker: "La solución",
    title: "De la foto a la prueba en 30 segundos",
    step: "PASO",
    steps: [
      { title: "Foto + GPS", text: "Sacás una foto del evento. La app toma la ubicación o la elegís en el mapa." },
      { title: "Huella SHA-256", text: "El celular calcula el hash de la imagen: cualquier edición posterior se detecta." },
      { title: "Verificación con IA", text: "Firecrawl busca alertas oficiales y medios locales de la zona y asigna un Trust Score." },
      { title: "Prueba en Solana", text: "El hash queda en un SPL Memo en Devnet y quien reporta recibe 0.005 SOL." },
    ],
  },
  data: {
    kicker: "Datos en vivo",
    title: "Un dataset ambiental abierto",
    live: "Estos gráficos se calculan ahora mismo con los reportes guardados en Supabase.",
    seed: "Estos gráficos se calculan con los reportes de la red.",
    kpis: ["Eventos reportados", "Confirmaciones vecinales", "Alertas alta o crítica", "Trust Score promedio"],
    cards: ["Eventos por categoría", "Eventos por severidad", "Confianza de la red", "Reportes acumulados"],
    gauge: "Trust Score promedio",
    catTip: (n, l) => `${l}: ${n} reporte${n === 1 ? "" : "s"}`,
    sevTip: (n, l) => `Severidad ${l.toLowerCase()}: ${n} reporte${n === 1 ? "" : "s"}`,
    areaTip: (n) => `${n} reportes acumulados`,
  },
  feed: {
    kicker: "Feed de pruebas verificables",
    title: "Cada reporte, auditable",
    text: "Los últimos reportes de la red, con su huella de evidencia y su estado on-chain.",
    source: { supabase: "EN VIVO · SUPABASE", other: "DATOS DE LA RED" },
    cols: ["Evento", "Ubicación", "Trust", "SHA-256", "Prueba"],
    copy: "Copiar hash",
    copied: "Copiado",
    viewTx: "Ver en Solana",
    ready: "Listo para anclar",
    memo: "Contenido del SPL Memo",
    reward: "SOL de recompensa al reportero",
    treasury: "Treasury en Explorer",
  },
  pilot: {
    kicker: "Piloto local → escala DePIN global",
    title: "Piloto en los Andes. Pensado para cada región vulnerable al clima.",
    text: "El dataset actual viene de Jujuy y el Norte argentino: incendios en Yungas, heladas en la Puna, sequías de humedales y aludes en la Quebrada, donde los vecinos lo ven primero.",
    stats: ["reportes piloto en Argentina", "tipos de amenaza cubiertos", "países con reportes"],
    why: [
      { title: "Cero hardware", text: "Cada smartphone es un nodo. No hay sensores que comprar, instalar ni mantener." },
      { title: "Centavos por prueba", text: "Una transacción de Solana por reporte: el costo crece con los reportes, no con la infraestructura." },
      { title: "Sirve en cualquier región e idioma", text: "Firecrawl busca las fuentes oficiales de cada zona y ElevenLabs habla 29 idiomas." },
    ],
    regionsTitle: "La misma arquitectura, en cualquier región",
    live: "Piloto activo",
    next: "Lista para replicar",
    regions: ["Andes · Argentina", "Amazonía y Pantanal", "Sahel", "Sudeste asiático", "Mediterráneo", "Himalaya"],
  },
  showcase: {
    kicker: "La app",
    title: "Una PWA que entra en cualquier celular",
    text: "Se instala desde el navegador, funciona con mala señal y no pide crear cuentas.",
    items: [
      { title: "Mapa en vivo", text: "Vista oscura o satelital. Los reportes nuevos aparecen sin recargar." },
      { title: "Briefing hablado", text: "Una voz resume las 3 alertas más graves de tu zona en 45 palabras." },
      { title: "Exportá los datos", text: "Descargá todo el dataset en GeoJSON o CSV desde la pestaña Impacto." },
    ],
  },
  arch: {
    kicker: "Arquitectura",
    title: "Foto → SHA-256 → Firecrawl → Solana",
    text: "Sin contratos en Rust: transacciones estándar con el SPL Memo Program que cualquiera puede auditar en Solana Explorer.",
    blocks: ["Foto", "SHA-256", "Firecrawl", "Memo"],
    stack: [
      { name: "Solana Devnet", role: "Capa de confianza", text: "El SPL Memo vuelve inmutable cada hash de evidencia, y las micro-recompensas de 0.005 SOL incentivan reportes verídicos." },
      { name: "Firecrawl", role: "Verificación", text: "Contraste automático con fuentes oficiales y medios locales de la zona de cada reporte." },
      { name: "ElevenLabs", role: "Accesibilidad", text: "Alertas de voz accesibles: un briefing de seguridad hablado de 45 palabras con los eventos más graves." },
      { name: "Supabase Realtime + PWA", role: "En vivo y mobile-first", text: "Mapa en vivo que se actualiza sin recargar, almacenamiento de fotos y una app instalable mobile-first." },
    ],
  },
  final: {
    a: "Cada reporte es una prueba.",
    b: "Cada prueba, una alerta temprana.",
    map: "Abrir mapa en vivo",
  },
  footer: {
    tagline: "DePIN ciudadana para alertas climáticas verificadas.",
    network: "Red",
    online: "Solana Devnet · en línea",
    checking: "Solana Devnet · consultando…",
    offline: "Solana Devnet · sin respuesta",
    slot: "slot",
    product: "Producto",
    app: "App en vivo",
    judge: "Judge Mode",
    code: "Código fuente",
    built: "Hecho en Jujuy Build Station, Argentina",
    event: "Dev3pack × Solana University Global Hackathon",
  },
};

const DICTS: Record<Lang, Dict> = { en, es };
const KEY = "ecopulse.lang.v1";

const LangContext = createContext<{ lang: Lang; t: Dict; setLang: (l: Lang) => void }>({ lang: "en", t: en, setLang: () => {} });

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    const stored = localStorage.getItem(KEY);
    if (stored === "en" || stored === "es") setLangState(stored);
    else if (navigator.language?.toLowerCase().startsWith("es")) setLangState("es");
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === "es" ? "es-AR" : "en";
  }, [lang]);

  const setLang = (l: Lang) => {
    localStorage.setItem(KEY, l);
    setLangState(l);
  };

  return <LangContext.Provider value={{ lang, t: DICTS[lang], setLang }}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);
