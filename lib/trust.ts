export function bumpTrustScore(current: number, confirmations: number): number {
  const gain = confirmations <= 5 ? 6 : 2;
  return Math.min(100, current + gain);
}
