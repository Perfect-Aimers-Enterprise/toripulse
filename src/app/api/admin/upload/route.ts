import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { uploadImageBuffer, sniffImage } from "@/lib/cloudinary";
import { compressImage } from "@/lib/image-process";

export const runtime = "nodejs";
const MAX_BYTES = 10 * 1024 * 1024; // raw input cap; stored output is always <= 1 MB

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && process.env.NEXT_PUBLIC_APP_URL && origin !== new URL(process.env.NEXT_PUBLIC_APP_URL).origin)
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const user = await getSessionUser();
  if (!user || !(user.isOwner || user.permissions.has("media.manage")))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!(await rateLimit("upload", user.id, 30, 600)).ok) return NextResponse.json({ error: "Too many uploads. Wait a few minutes." }, { status: 429 });

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file provided." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Image must be 10 MB or smaller." }, { status: 413 });

  const buf = Buffer.from(await file.arrayBuffer());
  if (!sniffImage(buf)) return NextResponse.json({ error: "Only JPEG, PNG, WebP or GIF images are allowed." }, { status: 415 });

  try {
    const processed = await compressImage(buf);
    const r = await uploadImageBuffer(processed.buffer);
    const alt = String(form.get("alt") ?? "").slice(0, 200) || null;
    const asset = await db.mediaAsset.create({
      data: { publicId: r.public_id, url: r.secure_url, width: r.width, height: r.height, format: r.format, bytes: r.bytes, altText: alt, uploadedById: user.id },
    });
    return NextResponse.json({ id: asset.id, url: asset.url, width: asset.width, height: asset.height });
  } catch (e) {
    if (e instanceof Error && e.message.includes("compressed below 1 MB")) return NextResponse.json({ error: e.message }, { status: 422 });
    return NextResponse.json({ error: "Upload failed. Check Cloudinary configuration." }, { status: 502 });
  }
}
