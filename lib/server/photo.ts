import { createHash } from "node:crypto";
import sharp from "sharp";

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
export const MAX_REPORT_BYTES = 4 * Math.ceil(MAX_IMAGE_BYTES / 3) + 8 * 1024;

export async function preparePhoto(value: unknown) {
  if (typeof value !== "string") return null;
  const match = /^data:image\/(jpeg|png|webp);base64,([a-zA-Z0-9+/]+={0,2})$/.exec(value);
  if (!match || match[2].length % 4 !== 0) return null;
  const input = Buffer.from(match[2], "base64");
  if (input.length > MAX_IMAGE_BYTES || input.toString("base64") !== match[2]) return null;
  try {
    const image = sharp(input, { limitInputPixels: 16_000_000, failOn: "warning" });
    const metadata = await image.metadata();
    if (metadata.format !== match[1] || (metadata.pages ?? 1) !== 1) return null;
    const bytes = await image.rotate().resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true }).jpeg().toBuffer();
    return { bytes, sha256: createHash("sha256").update(bytes).digest("hex") };
  } catch {
    return null;
  }
}
