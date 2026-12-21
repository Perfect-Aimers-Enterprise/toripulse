import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { randomBytes } from "node:crypto";
import { compressImage, MAX_IMAGE_BYTES } from "../src/lib/image-process";

test("large incompressible JPEG ends up <= 1 MB", async () => {
  const W = 4000, H = 3000;
  const input = await sharp(randomBytes(W * H * 3), { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 95 }).toBuffer();
  assert.ok(input.length > 5_000_000);
  const out = await compressImage(input);
  assert.ok(out.buffer.length <= MAX_IMAGE_BYTES); assert.ok(out.width <= 2000);
});
test("images narrower than 480px are still accepted (regression)", async () => {
  const input = await sharp({ create: { width: 300, height: 100, channels: 3, background: "#008751" } }).png().toBuffer();
  assert.equal((await compressImage(input)).width, 300);
});
test("animated GIF keeps its frames", async () => {
  const frames = await Promise.all([0, 1, 2].map((i) => sharp({ create: { width: 400, height: 300, channels: 3, background: { r: i * 80, g: 135, b: 81 } } }).raw().toBuffer()));
  const gif = await sharp(Buffer.concat(frames), { raw: { width: 400, height: 900, channels: 3, pageHeight: 300 } }).gif({ loop: 0 }).toBuffer();
  const out = await compressImage(gif);
  assert.equal((await sharp(out.buffer, { animated: true }).metadata()).pages, 3);
});
test("non-images are rejected", async () => { await assert.rejects(compressImage(Buffer.from("not an image"))); });
