import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import sharp from "sharp";
import { preparePhoto } from "../lib/server/photo";

const image = () => sharp({ create: { width: 16, height: 8, channels: 3, background: "red" } });

test("the hash is over precisely the JPEG stored and published, not the original", async () => {
  const input = await image().png().toBuffer();
  const photo = await preparePhoto(`data:image/png;base64,${input.toString("base64")}`);
  assert.ok(photo);
  assert.equal((await sharp(photo.bytes).metadata()).format, "jpeg");
  assert.equal(photo.sha256, createHash("sha256").update(photo.bytes).digest("hex"));
  assert.notEqual(photo.sha256, createHash("sha256").update(input).digest("hex"));
  assert.equal((await preparePhoto(`data:image/png;base64,${input.toString("base64")}`))?.sha256, photo.sha256);
});

test("malformed data, MIME mismatches and oversized images are rejected", async () => {
  const png = await image().png().toBuffer();
  assert.equal(await preparePhoto(`data:image/jpeg;base64,${png.toString("base64")}`), null);
  assert.equal(await preparePhoto("data:image/png;base64,abcd"), null);
  assert.equal(await preparePhoto("data:image/svg+xml;base64,PHN2Zz4="), null);
  assert.equal(await preparePhoto(`data:image/jpeg;base64,${Buffer.alloc(3 * 1024 * 1024 + 1).toString("base64")}`), null);
});
