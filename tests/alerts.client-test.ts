import assert from "node:assert/strict";
import { test } from "node:test";
import { isActiveAlert } from "../lib/alert-status";
import { buildBriefing } from "../lib/briefing";
import { buildSeedReports } from "../lib/seed";
import type { EcoReport } from "../lib/types";

test("briefings exclude demo, stale, unsupported and merely anchored reports", () => {
  const seed = buildSeedReports()[0];
  const now = Date.now();
  const active: EcoReport = {
    ...seed, source: "citizen", category: "fire", severity: "high", status: "verified",
    photoVerified: true, confirmations: 1, createdAt: new Date(now - 1_000).toISOString(), locationName: "Lugar ciudadano",
  };
  const excluded: EcoReport[] = [
    { ...active, source: "seed" },
    { ...active, confirmations: 0 },
    { ...active, photoVerified: false },
    { ...active, signature: "anchored", status: "pending" },
    { ...active, createdAt: new Date(now - 24 * 3_600_000).toISOString() },
    { ...active, createdAt: new Date(now + 3_600_000).toISOString() },
  ];
  assert.ok(isActiveAlert(active, now));
  assert.ok(excluded.every((report) => !isActiveAlert(report, now)));
  assert.match(buildBriefing(excluded, "NOA"), /sin alertas ciudadanas vigentes/);
  assert.match(buildBriefing([...excluded, active], "NOA"), /Lugar ciudadano/);
});
