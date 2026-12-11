import { Droplets, Flame, Snowflake, Waves, type LucideIcon } from "lucide-react";
import type { Category, Severity } from "./types";

export const CATEGORIES: Record<
  Category,
  { label: string; short: string; icon: LucideIcon; color: string; ring: string; text: string; bg: string }
> = {
  fire: {
    label: "Incendio / Calor",
    short: "Incendio",
    icon: Flame,
    color: "#f43f5e",
    ring: "ring-rose-500/60",
    text: "text-rose-400",
    bg: "bg-rose-500/15",
  },
  frost: {
    label: "Helada",
    short: "Helada",
    icon: Snowflake,
    color: "#38bdf8",
    ring: "ring-sky-400/60",
    text: "text-sky-300",
    bg: "bg-sky-400/15",
  },
  drought: {
    label: "Sequía / Humedal",
    short: "Sequía",
    icon: Droplets,
    color: "#fbbf24",
    ring: "ring-amber-400/60",
    text: "text-amber-300",
    bg: "bg-amber-400/15",
  },
  flood: {
    label: "Inundación / Alud",
    short: "Inundación",
    icon: Waves,
    color: "#818cf8",
    ring: "ring-indigo-400/60",
    text: "text-indigo-300",
    bg: "bg-indigo-400/15",
  },
};

export const CATEGORY_KEYS = Object.keys(CATEGORIES) as Category[];

export const SEVERITIES: Record<
  Severity,
  { label: string; rank: number; badge: string; dot: string }
> = {
  low: { label: "Baja", rank: 1, badge: "bg-emerald-400/15 text-emerald-300 ring-emerald-400/40", dot: "bg-emerald-400" },
  medium: { label: "Media", rank: 2, badge: "bg-amber-400/15 text-amber-300 ring-amber-400/40", dot: "bg-amber-400" },
  high: { label: "Alta", rank: 3, badge: "bg-orange-500/15 text-orange-300 ring-orange-500/40", dot: "bg-orange-500" },
  critical: { label: "Crítica", rank: 4, badge: "bg-rose-500/20 text-rose-300 ring-rose-500/50", dot: "bg-rose-500" },
};

export const SEVERITY_KEYS = Object.keys(SEVERITIES) as Severity[];

export function isCategory(v: unknown): v is Category {
  return typeof v === "string" && Object.hasOwn(CATEGORIES, v);
}

export function isSeverity(v: unknown): v is Severity {
  return typeof v === "string" && Object.hasOwn(SEVERITIES, v);
}

export function trustTone(score: number) {
  if (score >= 80) return { label: "Alta confianza", text: "text-emerald-300", bar: "bg-emerald-400" };
  if (score >= 55) return { label: "Confianza media", text: "text-amber-300", bar: "bg-amber-400" };
  return { label: "Sin verificar", text: "text-rose-300", bar: "bg-rose-500" };
}
