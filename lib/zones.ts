import type { EcoReport } from "./types";

const inNoa = (r: Pick<EcoReport, "lat" | "lng">) => r.lat <= -21 && r.lat >= -28 && r.lng >= -69 && r.lng <= -62;

export const ZONES = {
  all: { label: "Toda la red", test: (_r: EcoReport) => true },
  noa: { label: "NOA / Andes", test: (r: EcoReport) => inNoa(r) },
  latam: { label: "Resto LatAm", test: (r: EcoReport) => !inNoa(r) },
} as const;

export type Zone = keyof typeof ZONES;

export function isZone(v: unknown): v is Zone {
  return typeof v === "string" && Object.hasOwn(ZONES, v);
}
