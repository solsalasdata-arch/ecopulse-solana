import assert from "node:assert/strict";
import { test } from "node:test";
import { isActiveAlert, isDemoReport, isOperationalAlert, isWithinAlertWindow } from "../lib/alert-status";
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
  assert.match(buildBriefing([{ ...active, severity: "low" }], "NOA"), /incendio baja en Lugar ciudadano/);
  assert.ok(isActiveAlert({ ...active, confirmations: 0, corroborations: 1 }, now));
});

test("critical demo reports remain visible as samples and never count as operational", () => {
  const seed = buildSeedReports().find((report) => report.severity === "critical")!;
  const now = Date.now();
  const eligible: EcoReport = {
    ...seed, source: "citizen", photoVerified: true, status: "verified",
    confirmations: 1, createdAt: new Date(now - 1_000).toISOString(),
  };
  assert.ok(isWithinAlertWindow(eligible, now));
  assert.equal(isWithinAlertWindow({ ...eligible, createdAt: new Date(now + 1_000).toISOString() }, now), false);
  assert.ok(isDemoReport(seed, "supabase"));
  assert.ok(isDemoReport(eligible, "memory"));
  assert.equal(isDemoReport(eligible, "supabase"), false);
  assert.equal(isOperationalAlert(seed, "supabase", false, now), false);
  assert.equal(isOperationalAlert(eligible, "memory", false, now), false);
  assert.equal(isOperationalAlert(eligible, "supabase", true, now), false);
  assert.ok(isOperationalAlert(eligible, "supabase", false, now));
});
