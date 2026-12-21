import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { claimAndDispatch } from "@/lib/notifications/dispatch";

export const runtime = "nodejs";
export const maxDuration = 60;

function authorised(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

/**
 * Daily housekeeping. Scheduled articles already go live at their time (visibility is time-based),
 * so this only tidies their status and sends any new-story notifications that haven't gone out yet.
 */
export async function GET(req: Request) {
  if (!authorised(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const flipped = await db.article.updateMany({ where: { status: "SCHEDULED", scheduledFor: { lte: new Date() } }, data: { status: "PUBLISHED", scheduledFor: null } });
  const pending = await db.article.findMany({ where: { status: "PUBLISHED", notifiedAt: null, publishedAt: { gte: new Date(Date.now() - 3 * 86400e3), lte: new Date() } }, select: { id: true }, take: 20 });
  for (const a of pending) await claimAndDispatch(a.id);
  return NextResponse.json({ published: flipped.count, notified: pending.length });
}
