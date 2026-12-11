import assert from "node:assert/strict";
import { test } from "node:test";
import { clearReportDraft, readReportDraft, saveReportDraft } from "../lib/client/report-draft";

test("draft restores evidence and approximate location without signing data, and expires or can be discarded", () => {
  const saved = new Map<string, string>();
  const storage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => { saved.set(key, value); },
    removeItem: (key: string) => { saved.delete(key); },
  };
  const draft = {
    image: "data:image/jpeg;base64,YQ==",
    location: { lat: -23.7364, lng: -64.8545, accuracy: 12, source: "gps" },
    category: "fire", severity: "high", description: "Smoke",
    walletAddress: "do not store", proof: { signature: "do not store" },
  } as const;
  saveReportDraft(storage, draft, 100);
  assert.deepEqual(readReportDraft(storage, 101), {
    image: draft.image, location: { lat: -23.74, lng: -64.85, accuracy: null, source: "manual" },
    category: "fire", severity: "high", description: "Smoke",
  });
  assert.equal(readReportDraft(storage, 100 + 7 * 24 * 3_600_000), null);
  assert.equal(saved.size, 0);
  saveReportDraft(storage, draft, 100);
  clearReportDraft(storage);
  assert.equal(saved.size, 0);
});
