export function timeAgo(iso: string) {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const m = Math.round(diff / 60000);
  if (m < 1) return "ahora";
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} d`;
}

export function formatSol(v: number | null | undefined, digits = 4, lang: "en" | "es" = "es") {
  if (v == null) return "—";
  return `${v.toLocaleString(lang === "en" ? "en-US" : "es-AR", { maximumFractionDigits: digits, minimumFractionDigits: 0 })} SOL`;
}
