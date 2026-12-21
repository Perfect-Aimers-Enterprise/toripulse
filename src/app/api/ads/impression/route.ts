import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { lagosToday } from "@/lib/ads/dates";

export const runtime = "nodejs";
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse/i;

export async function POST(req: Request) {
  if (BOT.test(req.headers.get("user-agent") ?? "")) return new NextResponse(null, { status: 204 });
  const body = z.object({ id: z.string().min(1).max(40) }).safeParse(await req.json().catch(() => null));
  if (!body.success) return new NextResponse(null, { status: 400 });
  const day = lagosToday();
  const ad = await db.advertisement.findFirst({ where: { id: body.data.id, isActive: true }, select: { id: true } });
  if (!ad) return new NextResponse(null, { status: 204 });
  await db.$transaction([
    db.advertisement.update({ where: { id: ad.id }, data: { impressions: { increment: 1 } } }),
    db.advertisementDailyStat.upsert({ where: { advertisementId_day: { advertisementId: ad.id, day } }, update: { impressions: { increment: 1 } }, create: { advertisementId: ad.id, day, impressions: 1 } }),
  ]);
  return new NextResponse(null, { status: 204 });
}
