import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { purgeOrphanMedia } from "@/lib/media";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret ?? ""}`);
  if (!secret || got.length !== want.length || !timingSafeEqual(got, want)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const removed = await purgeOrphanMedia();
  const oldViews = await db.pageView.deleteMany({ where: { day: { lt: new Date(Date.now() - 400 * 86400e3) } } }); // retention: ~13 months
  const oldLimits = await db.rateLimitHit.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 2 * 86400e3) } } });
  return NextResponse.json({ removed, pageViewsPurged: oldViews.count, rateLimitRowsPurged: oldLimits.count });
}
