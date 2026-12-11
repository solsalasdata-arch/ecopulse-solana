import assert from "node:assert/strict";
import { test } from "node:test";
import { anchorMemo, matchesAnchorMemo } from "../lib/anchor-memo";

test("memos bind the immutable report fields and support matching legacy submissions", () => {
  const report = { id: "id", category: "fire", sha256: "digest" } as const;
  const memo = anchorMemo(report);
  assert.deepEqual(memo, { app: "EcoPulse", v: 1, id: "id", cat: "fire", sha256: "digest" });
  assert.ok(matchesAnchorMemo(memo, report));
  assert.ok(matchesAnchorMemo({ ...memo, v: undefined, score: 50 }, report));
  assert.ok(!matchesAnchorMemo({ ...memo, cat: "frost" }, report));
  assert.ok(!matchesAnchorMemo({ ...memo, v: 2 }, report));
  assert.ok(!matchesAnchorMemo({ ...memo, sha256: "other" }, report));
});
