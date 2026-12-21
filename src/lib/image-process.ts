import sharp from "sharp";

/** Hard ceiling for any stored image. */
export const MAX_IMAGE_BYTES = 1_000_000;
const MAX_INPUT_PIXELS = 40_000_000; // decompression-bomb guard
const QUALITIES = [82, 72, 62, 52, 42];

export type ProcessedImage = { buffer: Buffer; width: number; height: number; format: "webp" };

/**
 * Re-encodes any accepted image (JPEG/PNG/WebP/GIF, animation preserved) as WebP,
 * strips metadata (including GPS), caps width at 2000px and steps quality and then
 * dimensions down until the result is <= 1 MB. Throws if that is impossible.
 */
export async function compressImage(input: Buffer): Promise<ProcessedImage> {
  const opts = { animated: true, limitInputPixels: MAX_INPUT_PIXELS } as const;
  const meta = await sharp(input, opts).metadata();
  let width = Math.min(meta.width ?? 2000, 2000);
  const minWidth = Math.min(480, width); // small images must still get at least one attempt

  while (width >= minWidth) {
    for (const quality of QUALITIES) {
      const { data, info } = await sharp(input, opts)
        .rotate() // honour EXIF orientation before metadata is dropped
        .resize({ width, withoutEnlargement: true })
        .webp({ quality, effort: 4 })
        .toBuffer({ resolveWithObject: true });
      if (data.length <= MAX_IMAGE_BYTES) {
        return { buffer: data, width: info.width, height: info.pageHeight ?? info.height, format: "webp" };
      }
    }
    width = Math.round(width * 0.8);
  }
  throw new Error("This image can't be compressed below 1 MB. Try a smaller or simpler image.");
}
