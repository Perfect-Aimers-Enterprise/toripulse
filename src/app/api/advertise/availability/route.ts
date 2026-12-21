import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { holdingWhere } from "@/lib/ads/booking";
import { lagosToday, isoDay } from "@/lib/ads/dates";

export const runtime = "nodejs";

/** Public: only date ranges that are already taken. No advertiser details. */
export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("slot") ?? "";
  const slot = await db.advertisementSlot.findUnique({ where: { code }, select: { id: true } });
  if (!slot) return NextResponse.json({ booked: [] });
  const rows = await db.advertisementBooking.findMany({ where: { slotId: slot.id, endDate: { gt: lagosToday() }, AND: [holdingWhere()] }, select: { startDate: true, endDate: true }, orderBy: { startDate: "asc" } });
  return NextResponse.json({ booked: rows.map((r) => ({ from: isoDay(r.startDate), to: isoDay(new Date(r.endDate.getTime() - 86400000)) })) });
}
