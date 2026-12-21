import "server-only";
import sharp from "sharp";
import { compressImage } from "@/lib/image-process";
import { sniffImage, uploadImageBuffer, deleteImages } from "@/lib/cloudinary";

const MAX_INPUT = 10 * 1024 * 1024;

export type BannerResult = { ok: true; publicId: string; url: string } | { ok: false; error: string; status: number };

/** Validates, compresses (<= 1 MB) and uploads an advertiser banner. Must match the slot's proportions. */
export async function processBanner(file: File, slot: { width: number; height: number }): Promise<BannerResult> {
  if (file.size > MAX_INPUT) return { ok: false, error: "Banner must be 10 MB or smaller.", status: 413 };
  const buf = Buffer.from(await file.arrayBuffer());
  if (!sniffImage(buf)) return { ok: false, error: "Banner must be a JPEG, PNG, WebP or GIF image.", status: 415 };
  try {
    const meta = await sharp(buf, { limitInputPixels: 40_000_000 }).metadata();
    const w = meta.width ?? 0, h = meta.pageHeight ?? meta.height ?? 0;
    const ratio = w / h, want = slot.width / slot.height;
    if (!w || !h || Math.abs(ratio - want) / want > 0.03 || w < slot.width)
      return { ok: false, error: `Banner must be ${slot.width} × ${slot.height} px (or the same proportions and at least ${slot.width} px wide). Yours is ${w} × ${h} px.`, status: 422 };
    const out = await compressImage(buf);
    const r = await uploadImageBuffer(out.buffer, "toripulse/ads");
    return { ok: true, publicId: r.public_id, url: r.secure_url };
  } catch (e) {
    return { ok: false, error: e instanceof Error && e.message.includes("compressed") ? e.message : "We couldn't process that image. Please try another file.", status: 422 };
  }
}

export const discardBanner = (publicId: string) => deleteImages([publicId]).catch(() => []);
