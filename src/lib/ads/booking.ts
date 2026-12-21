import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { overlaps } from "@/lib/ads/dates";

/** Statuses that occupy a slot. Unpaid holds only count for 30 minutes. */
export const HOLD_MINUTES = 30;
export const holdingWhere = (): Prisma.AdvertisementBookingWhereInput => ({
  OR: [
    { status: { in: ["AWAITING_APPROVAL", "CORRECTION_REQUESTED", "APPROVED", "ACTIVE", "PAUSED"] } },
    { status: "PENDING_PAYMENT", createdAt: { gte: new Date(Date.now() - HOLD_MINUTES * 60_000) } },
  ],
});

type Client = Prisma.TransactionClient | typeof db;

export async function findConflict(c: Client, slotId: string, start: Date, end: Date, excludeBookingId?: string) {
  const others = await c.advertisementBooking.findMany({
    where: { slotId, ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}), startDate: { lt: end }, endDate: { gt: start }, AND: [holdingWhere()] },
    select: { id: true, startDate: true, endDate: true },
  });
  return others.find((o) => overlaps(start, end, o.startDate, o.endDate)) ?? null;
}

/** Serialises concurrent bookings for one slot so two advertisers can't both claim the same days. */
export async function lockSlot(tx: Prisma.TransactionClient, slotId: string) {
  await tx.$queryRaw`SELECT id FROM "AdvertisementSlot" WHERE id = ${slotId} FOR UPDATE`;
}

/** Approval-time check: only campaigns that are actually approved/live can block a new approval. */
export async function findApprovedConflict(slotId: string, start: Date, end: Date, excludeBookingId: string) {
  return db.advertisementBooking.findFirst({
    where: { slotId, id: { not: excludeBookingId }, status: { in: ["APPROVED", "ACTIVE", "PAUSED"] }, startDate: { lt: end }, endDate: { gt: start } },
    select: { id: true, startDate: true, endDate: true },
  });
}
