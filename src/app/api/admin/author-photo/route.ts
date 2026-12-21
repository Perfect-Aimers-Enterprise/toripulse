import { NextResponse } from "next/server";
import sharp from "sharp";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { uploadImageBuffer, sniffImage, deleteImages } from "@/lib/cloudinary";
import { logAudit } from "@/lib/admin/audit";
import { revalidateSite } from "@/lib/revalidate";

export const runtime = "nodejs";

/** Square 480px WebP portrait (always far below 1 MB). Replaces and deletes the previous photo. */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && process.env.NEXT_PUBLIC_APP_URL && origin !== new URL(process.env.NEXT_PUBLIC_APP_URL).origin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const user = await getSessionUser();
  if (!user || !(user.isOwner || user.permissions.has("staff.manage"))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!(await rateLimit("author-photo", user.id, 20, 600)).ok) return NextResponse.json({ error: "Too many uploads. Wait a few minutes." }, { status: 429 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const id = String(form?.get("id") ?? "");
  const kind = form?.get("kind") === "identity" ? "identity" : "staff";
  if (!(file instanceof File) || !id) return NextResponse.json({ error: "No file provided." }, { status: 400 });
  if (file.size > 10 * 1024 * 1024) return NextResponse.json({ error: "Image must be 10 MB or smaller." }, { status: 413 });
  const buf = Buffer.from(await file.arrayBuffer());
  if (!sniffImage(buf)) return NextResponse.json({ error: "Only JPEG, PNG, WebP or GIF images are allowed." }, { status: 415 });

  const old = kind === "identity" ? await db.editorialIdentity.findUnique({ where: { id }, select: { photoPublicId: true } }) : await db.companyStaff.findUnique({ where: { id }, select: { photoPublicId: true } });
  if (!old) return NextResponse.json({ error: "Profile not found." }, { status: 404 });

  try {
    const square = await sharp(buf, { limitInputPixels: 40_000_000 }).rotate().resize(480, 480, { fit: "cover", position: "attention" }).webp({ quality: 82 }).toBuffer();
    const r = await uploadImageBuffer(square, "toripulse/authors");
    const data = { photoUrl: r.secure_url, photoPublicId: r.public_id };
    if (kind === "identity") await db.editorialIdentity.update({ where: { id }, data }); else await db.companyStaff.update({ where: { id }, data });
    if (old.photoPublicId) await deleteImages([old.photoPublicId]).catch(() => []);
    await logAudit(user.id, "authors.photo_upload", kind === "identity" ? "EditorialIdentity" : "CompanyStaff", id);
    revalidateSite();
    return NextResponse.json({ url: r.secure_url });
  } catch {
    return NextResponse.json({ error: "We couldn't process that image. Please try another." }, { status: 422 });
  }
}
