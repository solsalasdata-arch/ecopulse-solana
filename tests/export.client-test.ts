import assert from "node:assert/strict";
import { test } from "node:test";
import { toCSV, toGeoJSON } from "../lib/client/export";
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
