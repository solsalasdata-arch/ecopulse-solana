import type { Severity } from "./types";

export interface TrustInput {
  hasPhoto: boolean;
  gpsAccuracy: number | null;
  confirmations: number;
  severity: Severity;
  hasWallet: boolean;
}

/**
 * Heuristic Trust Score (0-100) for a citizen report:
 * evidence (photo hash), GPS precision, signed identity and peer confirmations.
 */
export function computeTrustScore(i: TrustInput): number {
  let score = 30;
  if (i.hasPhoto) score += 20;
  if (i.hasWallet) score += 10;
  if (i.gpsAccuracy != null) {
    if (i.gpsAccuracy <= 25) score += 15;
    else if (i.gpsAccuracy <= 100) score += 10;
    else score += 4;
  }
  score += Math.min(i.confirmations, 5) * 6;
  if (i.severity === "critical" && i.confirmations === 0) score -= 5;
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function bumpTrustScore(current: number, confirmations: number): number {
  const gain = confirmations <= 5 ? 6 : 2;
  return Math.min(100, current + gain);
}
