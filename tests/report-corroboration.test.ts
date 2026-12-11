import assert from "node:assert/strict";
import { test } from "node:test";
import { countCorroborations } from "../lib/server/report-corroboration";

test("demo corroboration counts independent wallets with nearby verified evidence", () => {
  const report = {
    source: "citizen", photoVerified: true, walletAddress: "author", category: "fire",
    lat: 0, lng: 0, createdAt: "2026-01-01T12:00:00Z", confirmedBy: ["confirmed"],
  } as const;
  const base = { ...report, confirmedBy: [...report.confirmedBy] };
  const neighbor = { ...base, walletAddress: "neighbor", lng: 0.044 };
  const candidates = [
    base,
    { ...neighbor, lng: 0.046 },
    { ...neighbor, createdAt: "2026-01-01T06:00:00Z" },
    { ...neighbor, createdAt: "2026-01-01T18:00:00Z" },
    { ...neighbor, walletAddress: "confirmed" },
    { ...neighbor, walletAddress: "far", lng: 0.046 },
    { ...neighbor, walletAddress: "early", createdAt: "2026-01-01T05:59:59Z" },
    { ...neighbor, walletAddress: "late", createdAt: "2026-01-01T18:00:01Z" },
    { ...neighbor, walletAddress: "flood", category: "flood" as const },
    { ...neighbor, walletAddress: "seed", source: "seed" as const },
    { ...neighbor, walletAddress: "unverified", photoVerified: false },
    { ...neighbor, walletAddress: null },
  ];
  assert.equal(countCorroborations(base, candidates), 1);
  for (const createdAt of ["2026-01-01T06:00:00Z", "2026-01-01T18:00:00Z"]) {
    assert.equal(countCorroborations(base, [{ ...neighbor, createdAt }]), 1);
  }
  assert.equal(countCorroborations({ ...base, source: "seed" }, candidates), 0);
  assert.equal(countCorroborations({ ...base, photoVerified: false }, candidates), 0);
});
