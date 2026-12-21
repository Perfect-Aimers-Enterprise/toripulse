import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { processBanner, discardBanner } from "@/lib/ads/banner";
import { findConflict, lockSlot } from "@/lib/ads/booking";
import { addDays, lagosToday, parseDateInput } from "@/lib/ads/dates";
import { getCurrentSplit } from "@/lib/payments/split";
import { initializeTransaction } from "@/lib/payments/paystack";
import { appUrl } from "@/lib/newsletter/service";

export const runtime = "nodejs";
export const maxDuration = 60;

const schema = z.object({
  slotCode: z.string().min(1).max(60),
  durationDays: z.coerce.number().int().min(1).max(365),
  startDate: z.string(),
  companyName: z.string().trim().min(2).max(120),
  contactName: z.string().trim().min(2).max(80),
  email: z.email().max(254).transform((e) => e.toLowerCase()),
  phone: z.string().trim().min(7).max(25).regex(/^[+\d][\d\s()-]+$/, "Enter a valid phone number."),
  adTitle: z.string().trim().min(3).max(100),
  adDescription: z.string().trim().max(500).optional(),
  destinationUrl: z.url({ protocol: /^https$/, hostname: z.regexes.domain }).max(500),
  notes: z.string().trim().max(1000).optional(),
});

const err = (error: string, status = 400) => NextResponse.json({ error }, { status });

class Conflict extends Error {}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(appUrl()).origin) return err("Forbidden", 403);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("ad-book", ip, 6, 3600)).ok) return err("Too many booking attempts. Please try again later.", 429);

  const form = await req.formData().catch(() => null);
  if (!form) return err("Invalid request.");
  const parsed = schema.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) return err(parsed.error.issues[0]?.message ?? "Please check the form and try again.");
  const d = parsed.data;
  const banner = form.get("banner");
  if (!(banner instanceof File) || banner.size === 0) return err("Please upload your banner image.");

  // Everything price- and date-related is decided here, never taken from the browser.
  const slot = await db.advertisementSlot.findUnique({ where: { code: d.slotCode } });
  if (!slot || !slot.isAvailable || slot.format === "CUSTOM_HTML_DISABLED") return err("That placement isn't available for booking.", 404);
  if (!slot.allowedDurationsDays.includes(d.durationDays)) return err("Choose one of the available durations.");
  const start = parseDateInput(d.startDate);
  const today = lagosToday();
  if (!start || start <= today) return err("Campaigns must start from tomorrow onwards.");
  if (start > addDays(today, 180)) return err("Please choose a start date within the next 6 months.");
  const end = addDays(start, d.durationDays);
  const totalKobo = slot.pricePerDayKobo * d.durationDays;
  if (totalKobo < 10_000) return err("This placement has no price configured yet. Please contact us.", 409);

  const processed = await processBanner(banner, slot);
  if (!processed.ok) return err(processed.error, processed.status);

  const reference = `TP-${Date.now().toString(36).toUpperCase()}-${randomBytes(4).toString("hex").toUpperCase()}`;
  const split = await getCurrentSplit();
  let bookingId: string;
  let accessToken: string;
  try {
    const created = await db.$transaction(async (tx) => {
      await lockSlot(tx, slot.id);
      if (await findConflict(tx, slot.id, start, end)) throw new Conflict();
      const advertiser = await tx.advertiser.create({ data: { companyName: d.companyName, contactName: d.contactName, email: d.email, phone: d.phone } });
      const booking = await tx.advertisementBooking.create({
        data: { reference, accessToken: randomBytes(24).toString("base64url"), slotId: slot.id, advertiserId: advertiser.id, status: "PENDING_PAYMENT", startDate: start, durationDays: d.durationDays, endDate: end, totalKobo, notes: d.notes || null },
      });
      await tx.advertisement.create({ data: { bookingId: booking.id, title: d.adTitle, description: d.adDescription || null, destinationUrl: d.destinationUrl, imagePublicId: processed.publicId, imageUrl: processed.url } });
      await tx.payment.create({ data: { reference, bookingId: booking.id, amountKobo: totalKobo, splitGroupCode: split?.splitCode ?? null } });
      return booking;
    });
    bookingId = created.id; accessToken = created.accessToken;
  } catch (e) {
    await discardBanner(processed.publicId);
    if (e instanceof Conflict) return err("Those dates are no longer available for this placement. Please pick different dates.", 409);
    console.error("[ads] booking failed", e);
    return err("We couldn't create your booking. Please try again.", 500);
  }

  try {
    const tx = await initializeTransaction({
      email: d.email, amountKobo: totalKobo, reference, splitCode: split?.splitCode,
      callbackUrl: `${appUrl()}/advertise/payment/callback`, metadata: { bookingId, slot: slot.code },
    });
    return NextResponse.json({ url: tx.authorization_url, reference, manage: `${appUrl()}/advertise/manage/${accessToken}` });
  } catch (e) {
    console.error("[ads] paystack init failed", e);
    await db.$transaction([
      db.payment.update({ where: { reference }, data: { status: "FAILED", failureReason: "initialize failed" } }),
      db.advertisementBooking.update({ where: { id: bookingId }, data: { status: "EXPIRED" } }),
    ]);
    await discardBanner(processed.publicId);
    return err("Payment couldn't be started. Please try again in a moment.", 502);
  }
}
