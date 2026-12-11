import type { EcoReport } from "./types";

export type SubmittedSelfAnchor = { signature: string; lastValidBlockHeight?: number };

type MemoReport = Pick<EcoReport, "id" | "category" | "sha256">;

export function anchorMemo(report: MemoReport) {
  return { app: "EcoPulse", v: 1, id: report.id, cat: report.category, sha256: report.sha256 } as const;
}

export function matchesAnchorMemo(value: unknown, report: MemoReport) {
  if (!value || typeof value !== "object") return false;
  const memo = value as Record<string, unknown>;
  return memo.app === "EcoPulse" && (memo.v === undefined || memo.v === 1) &&
    memo.id === report.id && memo.cat === report.category && memo.sha256 === report.sha256;
}
