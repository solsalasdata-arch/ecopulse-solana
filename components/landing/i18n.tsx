"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Category, EcoReport, Severity } from "@/lib/types";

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
  app: {
    loadingMap: "Loading map…",
    events: (n: number) => `${n} events`,
    realtime: "Supabase realtime",
    supabase: "Supabase",
    localDemo: "local demo",
    baseLayer: "Base layer",
    basemap: { dark: "Map", satellite: "Satellite" } as Record<string, string>,
    nav: { map: "Map", report: "Report", alerts: "Alerts", impact: "Impact", reportAria: "Report event" },
    trust: { label: "Trust Score", high: "High confidence", medium: "Medium confidence", low: "Unverified" },
    devnetTitle: "View Treasury Wallet on Solana Explorer",
    viewExplorer: "View on Explorer",
    ago: { now: "now", min: (n: number) => `${n} min ago`, h: (n: number) => `${n} h ago`, d: (n: number) => `${n} d ago` },
    sheet: {
      close: "Close",
      citizen: "Citizen",
      confirmations: "confirmations",
      source: "source",
      confirmed: "Already confirmed",
      own: "Your report",
      confirm: "Confirm event",
      stopAudio: "Stop audio",
      listen: "Listen to alert",
      viewProof: "View proof on Solana Explorer",
      anchoring: "Anchoring on Devnet…",
      selfAnchor: "Anchor with my wallet (pays the fee)",
      noFunds: "Treasury out of Devnet funds",
      anchor: "Anchor evidence on Solana",
      reporter: "Reporter",
      toastConfirmed: (n: number) => `Event confirmed · Trust Score ${n}`,
      confirmFail: "Could not confirm",
      noAudio: "Your browser does not support synthesized audio",
      anchoredTreasury: "Evidence anchored on Solana Devnet",
      anchoredSelf: "Evidence anchored with your wallet",
      anchorError: "Anchoring failed",
    },
    form: {
      title: "Report event",
      subtitle: "Photo + GPS + hash, anchored on Solana",
      noWallet: "no wallet",
      photo: "Photo evidence",
      location: "Location",
      category: "Category",
      severity: "Severity",
      description: "Short description",
      takePhoto: "Take photo",
      cameraHint: "Rear camera or gallery",
      preview: "Preview",
      locating: "Getting GPS…",
      gpsUnavailable: "GPS unavailable · tap the map",
      manual: "Picked manually on the map",
      hide: "Hide",
      map: "Map",
      pickHint: "Tap the map to pin the event location.",
      placeholder: "e.g. smoke column on the slope, strong wind towards the town…",
      saving: "Verifying and saving…",
      anchoring: "Anchoring on Solana Devnet…",
      submit: "Submit report",
      activateSubmit: "Activate Demo Wallet and submit",
      publicNotice: "Your photo, approximate location, description, and wallet address will be public. Avoid sharing sensitive details.",
      footSelf: "Treasury out of funds: your wallet signs the on-chain memo and only pays the fee (~0.000005 SOL).",
      footLater: "Treasury out of funds: the report is saved and you can anchor it later from Impact.",
      footReward: (sol: number) => `Eligible verified reports can earn ${sol} Devnet SOL plus an on-chain evidence memo.`,
      notImage: "The file must be an image",
      photoFail: "Could not process the photo",
      saveFail: "Could not save",
      toastReward: (sol: number) => `Anchored on Devnet · +${sol} SOL`,
      toastSelf: "Anchored on Devnet with your wallet",
      anchorError: "Anchoring failed",
      sent: "Report submitted",
      sentSub: "Evidence recorded on the EcoPulse network",
      hashDone: "SHA-256 of the published photo",
      saved: "Report saved",
      anchoredReward: (sol: string) => `Anchored on Solana Devnet · +${sol} SOL`,
      anchoredSelf: "Anchored on Solana Devnet with your wallet",
      anchorPending: "On-chain anchoring pending",
      source: "source",
      viewTx: "View transaction on Solana Explorer",
      viewMap: "View on map",
      newReport: "New report",
      progress: "Progress",
      steps: ["Photo", "Verifying", "Anchoring on Solana"],
    },
    alerts: {
      title: "Alerts",
      subtitle: "Sorted by severity and confidence",
      generating: "Generating voice…",
      playing: "Playing briefing…",
      listen: "Listen to Zone Briefing",
      top3: "top 3 alerts",
      browserVoice: "browser voice",
      aiVoice: "ElevenLabs AI voice",
      loading: "Loading alerts…",
      toastBrowser: "Browser voice (ElevenLabs unavailable)",
      toastNoAudio: "Audio unavailable in this browser",
      zones: { all: "Whole network", noa: "NOA / Andes", latam: "Rest of LatAm" } as Record<string, string>,
    },
    impact: {
      title: "Impact",
      subtitle: "Your wallet, reports and rewards on Devnet",
      disconnect: "Disconnect",
      refresh: "Refresh balance",
      demoNote: "Demo Wallet stored in this browser (localStorage). Devnet only.",
      another: "Generate another",
      connect: "Connect a wallet",
      connectHint: "To sign your reports and receive Devnet SOL rewards.",
      judgeCta: "Judge Mode · Activate Devnet Demo Wallet",
      sent: "Reports submitted",
      verified: "Verified on-chain",
      rewards: "Rewards earned",
      given: "Confirmations given",
      avgRep: "Average reputation of your reports",
      history: "Report history",
      emptyA: "You have not submitted reports yet. Use the",
      emptyB: "button to add your first evidence.",
      anchor: "Anchor",
      export: "Export open dataset",
      exportText: (n: number) => `${n} events with coordinates, Trust Score, SHA-256 hash and Solana signature. Ready for QGIS, Kepler.gl or pandas.`,
      network: "Network",
      reward: "Reward per report",
      program: "Program",
      notConfigured: "not configured",
      storage: "Storage",
      memory: "Memory (demo)",
      airdropOk: "1 Devnet SOL airdrop received",
      faucetClosed: "The Devnet RPC faucet is closed. Copy your address and request SOL at faucet.solana.com",
      faucetLimited: "Devnet faucet rate-limited for today.",
      airdropFail: "Airdrop failed.",
      anchoredT: "Anchored on Solana Devnet",
      anchoredS: "Anchored with your wallet on Devnet",
    },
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
  app: {
    loadingMap: "Cargando mapa…",
    events: (n: number) => `${n} eventos`,
    realtime: "Supabase realtime",
    supabase: "Supabase",
    localDemo: "demo local",
    baseLayer: "Capa base",
    basemap: { dark: "Mapa", satellite: "Satélite" } as Record<string, string>,
    nav: { map: "Mapa", report: "Reportar", alerts: "Alertas", impact: "Impacto", reportAria: "Reportar evento" },
    trust: { label: "Trust Score", high: "Alta confianza", medium: "Confianza media", low: "Sin verificar" },
    devnetTitle: "Ver Treasury Wallet en Solana Explorer",
    viewExplorer: "Ver en Explorer",
    ago: { now: "ahora", min: (n: number) => `hace ${n} min`, h: (n: number) => `hace ${n} h`, d: (n: number) => `hace ${n} d` },
    sheet: {
      close: "Cerrar",
      citizen: "Ciudadano",
      confirmations: "confirmaciones",
      source: "fuente",
      confirmed: "Ya confirmaste",
      own: "Tu reporte",
      confirm: "Confirmar evento",
      stopAudio: "Detener audio",
      listen: "Escuchar alerta",
      viewProof: "Ver prueba en Solana Explorer",
      anchoring: "Anclando en Devnet…",
      selfAnchor: "Anclar con mi wallet (paga la comisión)",
      noFunds: "Treasury sin fondos en Devnet",
      anchor: "Anclar evidencia en Solana",
      reporter: "Reportero",
      toastConfirmed: (n: number) => `Evento confirmado · Trust Score ${n}`,
      confirmFail: "No se pudo confirmar",
      noAudio: "Tu navegador no soporta audio sintetizado",
      anchoredTreasury: "Evidencia anclada en Solana Devnet",
      anchoredSelf: "Evidencia anclada con tu wallet",
      anchorError: "Error al anclar",
    },
    form: {
      title: "Reportar evento",
      subtitle: "Foto + GPS + hash, anclado en Solana",
      noWallet: "sin wallet",
      photo: "Evidencia fotográfica",
      location: "Ubicación",
      category: "Categoría",
      severity: "Severidad",
      description: "Descripción breve",
      takePhoto: "Tomar foto",
      cameraHint: "Cámara trasera o galería",
      preview: "Vista previa",
      locating: "Obteniendo GPS…",
      gpsUnavailable: "GPS no disponible · tocá el mapa",
      manual: "Selección manual en mapa",
      hide: "Ocultar",
      map: "Mapa",
      pickHint: "Tocá el mapa para fijar el punto del evento.",
      placeholder: "Ej: columna de humo en la ladera, viento fuerte hacia el pueblo…",
      saving: "Verificando y guardando…",
      anchoring: "Anclando en Solana Devnet…",
      submit: "Enviar reporte",
      activateSubmit: "Activar Demo Wallet y enviar",
      publicNotice: "Tu foto, ubicación aproximada, descripción y dirección de wallet serán públicas. Evitá compartir datos sensibles.",
      footSelf: "Treasury sin fondos: tu wallet firma el memo on-chain y paga solo la comisión (~0.000005 SOL).",
      footLater: "Treasury sin fondos: el reporte se guarda y podés anclarlo después desde Impacto.",
      footReward: (sol: number) => `Los reportes verificados elegibles pueden recibir ${sol} SOL de Devnet y un memo con el hash de la evidencia.`,
      notImage: "El archivo debe ser una imagen",
      photoFail: "No se pudo procesar la foto",
      saveFail: "No se pudo guardar",
      toastReward: (sol: number) => `Anclado en Devnet · +${sol} SOL`,
      toastSelf: "Anclado en Devnet con tu wallet",
      anchorError: "Error al anclar",
      sent: "Reporte enviado",
      sentSub: "Evidencia registrada en la red EcoPulse",
      hashDone: "SHA-256 de la foto publicada",
      saved: "Reporte guardado",
      anchoredReward: (sol: string) => `Anclado en Solana Devnet · +${sol} SOL`,
      anchoredSelf: "Anclado en Solana Devnet con tu wallet",
      anchorPending: "Anclaje on-chain pendiente",
      source: "fuente",
      viewTx: "Ver transacción en Solana Explorer",
      viewMap: "Ver en el mapa",
      newReport: "Nuevo reporte",
      progress: "Progreso",
      steps: ["Foto", "Verificando", "Anclando en Solana"],
    },
    alerts: {
      title: "Alertas",
      subtitle: "Ordenadas por severidad y confianza",
      generating: "Generando voz…",
      playing: "Reproduciendo briefing…",
      listen: "Escuchar Briefing de Zona",
      top3: "top 3 alertas",
      browserVoice: "voz del navegador",
      aiVoice: "voz IA ElevenLabs",
      loading: "Cargando alertas…",
      toastBrowser: "Voz del navegador (ElevenLabs no disponible)",
      toastNoAudio: "Audio no disponible en este navegador",
      zones: { all: "Toda la red", noa: "NOA / Andes", latam: "Resto LatAm" } as Record<string, string>,
    },
    impact: {
      title: "Impacto",
      subtitle: "Tu wallet, reportes y recompensas en Devnet",
      disconnect: "Desconectar",
      refresh: "Actualizar saldo",
      demoNote: "Demo Wallet guardada en este navegador (localStorage). Solo para Devnet.",
      another: "Generar otra",
      connect: "Conectá una wallet",
      connectHint: "Para firmar tus reportes y recibir recompensas en SOL de Devnet.",
      judgeCta: "Judge Mode · Activar Demo Wallet Devnet",
      sent: "Reportes enviados",
      verified: "Verificados on-chain",
      rewards: "Recompensas cobradas",
      given: "Confirmaciones dadas",
      avgRep: "Reputación promedio de tus reportes",
      history: "Historial de reportes",
      emptyA: "Todavía no enviaste reportes. Usá el botón",
      emptyB: "para sumar tu primera evidencia.",
      anchor: "Anclar",
      export: "Exportar Dataset abierto",
      exportText: (n: number) => `${n} eventos con coordenadas, Trust Score, hash SHA-256 y firma Solana. Listo para QGIS, Kepler.gl o pandas.`,
      network: "Red",
      reward: "Recompensa por reporte",
      program: "Programa",
      notConfigured: "no configurada",
      storage: "Almacenamiento",
      memory: "Memoria (demo)",
      airdropOk: "Airdrop de 1 SOL Devnet recibido",
      faucetClosed: "El faucet RPC de Devnet está cerrado. Copiá tu address y pedí SOL en faucet.solana.com",
      faucetLimited: "Faucet de Devnet limitado por hoy.",
      airdropFail: "Airdrop falló.",
      anchoredT: "Anclado en Solana Devnet",
      anchoredS: "Anclado con tu wallet en Devnet",
    },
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

export function LangToggle({ className = "" }: { className?: string }) {
  const { lang, setLang } = useLang();
  const opts: Lang[] = ["en", "es"];
  return (
    <div role="group" aria-label="Language" className={`flex shrink-0 rounded-full border border-white/10 bg-white/[0.04] p-0.5 font-mono text-xs ${className}`}>
      {opts.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => setLang(o)}
          aria-pressed={lang === o}
          className={`rounded-full px-2.5 py-1 font-semibold uppercase transition ${lang === o ? "bg-emerald-400 text-slate-950" : "text-zinc-400 hover:text-white"}`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

/** Seed and citizen titles are stored in Spanish; English builds one from category and severity. */
export function reportTitle(r: EcoReport, lang: Lang, t: Dict) {
  return lang === "es" ? r.title : `${t.catShort[r.category]} · ${t.sev[r.severity]}`;
}

export function timeAgoT(iso: string, t: Dict) {
  const m = Math.round(Math.max(0, Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return t.app.ago.now;
  if (m < 60) return t.app.ago.min(m);
  const h = Math.round(m / 60);
  return h < 24 ? t.app.ago.h(h) : t.app.ago.d(Math.round(h / 24));
}
