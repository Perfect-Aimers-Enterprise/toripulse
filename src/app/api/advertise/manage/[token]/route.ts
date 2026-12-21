import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { processBanner, discardBanner } from "@/lib/ads/banner";
import { notifyAdvertisingTeam, row, table } from "@/lib/ads/notify";
import { appUrl } from "@/lib/newsletter/service";

export const runtime = "nodejs";
export const maxDuration = 60;

const schema = z.object({
  adTitle: z.string().trim().min(3).max(100),
  destinationUrl: z.url({ protocol: /^https$/, hostname: z.regexes.domain }).max(500),
});
const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Advertiser submits requested corrections via their private booking link. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(appUrl()).origin) return err("Forbidden", 403);
  const { token } = await params;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("ad-correct", `${ip}:${token}`, 6, 3600)).ok) return err("Too many attempts. Please try again later.", 429);

  const booking = await db.advertisementBooking.findUnique({ where: { accessToken: token }, include: { advertisement: true, advertiser: true, slot: true } });
  if (!booking?.advertisement) return err("Booking not found.", 404);
  if (booking.status !== "CORRECTION_REQUESTED") return err("This booking isn't waiting for corrections.", 409);

  const form = await req.formData().catch(() => null);
  if (!form) return err("Invalid request.");
  const parsed = schema.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) return err(parsed.error.issues[0]?.message ?? "Please check the form.");

  const banner = form.get("banner");
  let next: { publicId: string; url: string } | null = null;
  if (banner instanceof File && banner.size > 0) {
    const r = await processBanner(banner, booking.slot);
    if (!r.ok) return err(r.error, r.status);
    next = { publicId: r.publicId, url: r.url };
  }
  const old = booking.advertisement.imagePublicId;
  try {
    await db.$transaction([
      db.advertisement.update({ where: { id: booking.advertisement.id }, data: { title: parsed.data.adTitle, destinationUrl: parsed.data.destinationUrl, ...(next ? { imagePublicId: next.publicId, imageUrl: next.url } : {}) } }),
      db.advertisementBooking.update({ where: { id: booking.id }, data: { status: "AWAITING_APPROVAL" } }),
    ]);
  } catch {
    if (next) await discardBanner(next.publicId);
    return err("Couldn't save your changes. Please try again.", 500);
  }
  if (next) await discardBanner(old);
  await notifyAdvertisingTeam("Advertiser resubmitted corrections", `<p>${booking.advertiser.companyName} updated their advertisement and it is awaiting review again.</p>${table([row("Placement", booking.slot.name), row("Reference", booking.reference)])}`, `/admin/advertising/${booking.id}`);
  return NextResponse.json({ ok: true });
}
