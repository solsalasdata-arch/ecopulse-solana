import assert from "node:assert/strict";
import { test } from "node:test";
import { toCSV, toGeoJSON } from "../lib/client/export";
import { approximateReportLocation } from "../lib/report-location";
import { buildSeedReports } from "../lib/seed";

test("dataset exports round coordinates and omit direct photo and wallet links", () => {
  const report = {
    ...buildSeedReports()[0],
    lat: -25.123456,
    lng: -65.678901,
    walletAddress: "test-wallet-address",
    imageUrl: "https://example.com/report.jpg",
  };
  const geojson = toGeoJSON([report]);
  assert.deepEqual(geojson.features[0].geometry.coordinates, [-65.68, -25.12]);
  const csv = toCSV([report]);
  assert.match(csv, /,-25\.12,-65\.68,/);
  for (const output of [JSON.stringify(geojson), csv]) {
    assert.ok(!output.includes(report.walletAddress));
    assert.ok(!output.includes(report.imageUrl));
  }
});

test("public serialization and both exports round seed coordinates without changing the source", () => {
  const report = buildSeedReports()[0];
  const published = approximateReportLocation(report);
  assert.deepEqual([published.lat, published.lng], [-23.74, -64.85]);
  assert.deepEqual([report.lat, report.lng], [-23.7364, -64.8545]);
  assert.deepEqual(toGeoJSON([report]).features[0].geometry.coordinates, [-64.85, -23.74]);
  assert.match(toCSV([report]), /,-23\.74,-64\.85,/);
});

test("CSV neutralizes user formulas without changing negative numeric coordinates", () => {
  const report = { ...buildSeedReports()[0], title: "=1+1", description: "  @SUM(1)" };
  const csv = toCSV([report]);
  assert.ok(csv.includes(",'=1+1,'  @SUM(1),-23.74,-64.85,"));
});
