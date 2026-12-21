import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { lagosToday } from "@/lib/ads/dates";

export const runtime = "nodejs";
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse/i;

/** Counts the click then redirects. Destination was validated as https at booking time and re-checked here. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ad = await db.advertisement.findFirst({ where: { id: (await params).id, isActive: true }, select: { id: true, destinationUrl: true } });
  if (!ad || !/^https:\/\//i.test(ad.destinationUrl)) return NextResponse.redirect(new URL("/", req.url));
  if (!BOT.test(req.headers.get("user-agent") ?? "")) {
    const day = lagosToday();
    await db.$transaction([
      db.advertisement.update({ where: { id: ad.id }, data: { clicks: { increment: 1 } } }),
      db.advertisementDailyStat.upsert({ where: { advertisementId_day: { advertisementId: ad.id, day } }, update: { clicks: { increment: 1 } }, create: { advertisementId: ad.id, day, clicks: 1 } }),
    ]).catch(() => null);
  }
  return NextResponse.redirect(ad.destinationUrl, 302);
}
