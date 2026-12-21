import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { buildSafe } from "@/lib/build-safe";
import { lagosToday } from "@/lib/ads/dates";

export const getSlot = cache((code: string) => buildSafe(() => db.advertisementSlot.findUnique({ where: { code } }), null));

/** The live paid advertisement for a slot today, if any. Date-driven, so it never depends on a cron having run. */
export const getLiveAd = cache(async (code: string) => {
  const today = lagosToday();
  return buildSafe(() => db.advertisement.findFirst({
    where: { isActive: true, booking: { status: { in: ["APPROVED", "ACTIVE"] }, startDate: { lte: today }, endDate: { gt: today }, slot: { code } } },
    select: { id: true, title: true, imageUrl: true },
    orderBy: { createdAt: "asc" },
  }), null);
});
