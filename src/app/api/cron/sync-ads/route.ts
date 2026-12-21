import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { lagosToday } from "@/lib/ads/dates";
import { HOLD_MINUTES } from "@/lib/ads/booking";
import { reconcileRefunds } from "@/lib/payments/refund";

export const runtime = "nodejs";

/** Housekeeping: start/expire campaigns and free abandoned unpaid holds. Serving itself is date-driven. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret ?? ""}`);
  if (!secret || got.length !== want.length || !timingSafeEqual(got, want)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const today = lagosToday();
  const expiring = await db.advertisementBooking.findMany({ where: { status: { in: ["APPROVED", "ACTIVE", "PAUSED"] }, endDate: { lte: today } }, select: { id: true } });
  const [started, expired, abandoned] = await Promise.all([
    db.advertisementBooking.updateMany({ where: { status: "APPROVED", startDate: { lte: today }, endDate: { gt: today } }, data: { status: "ACTIVE" } }),
    db.advertisementBooking.updateMany({ where: { id: { in: expiring.map((b) => b.id) } }, data: { status: "EXPIRED" } }),
    db.advertisementBooking.updateMany({ where: { status: "PENDING_PAYMENT", createdAt: { lt: new Date(Date.now() - HOLD_MINUTES * 60_000) }, payments: { none: { status: "SUCCESS" } } }, data: { status: "EXPIRED" } }),
  ]);
  await db.advertisement.updateMany({ where: { bookingId: { in: expiring.map((b) => b.id) } }, data: { isActive: false } });
  const refunds = await reconcileRefunds().catch(() => ({ checked: 0, changed: 0 }));
  return NextResponse.json({ started: started.count, expired: expired.count, abandoned: abandoned.count, refunds });
}
