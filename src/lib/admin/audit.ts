import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";

export async function logAudit(actorId: string | null, action: string, entityType?: string, entityId?: string, metadata?: Prisma.InputJsonValue) {
  await db.auditLog.create({ data: { actorId, action, entityType, entityId, metadata } });
}
