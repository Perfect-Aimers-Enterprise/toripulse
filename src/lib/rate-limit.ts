import "server-only";
import { db } from "@/lib/db";
import { createHash } from "node:crypto";

/**
 * Database-backed fixed-window limiter. Works across serverless instances
 * (an in-memory map does not). Uses AuditLog-independent table-free approach:
 * counts recent RateLimitHit rows.
 */
export const hashIdentifier = (v: string) =>
  createHash("sha256").update(`${process.env.NEXTAUTH_SECRET}:${v}`).digest("hex");

export async function rateLimit(bucket: string, identifier: string, max: number, windowSec: number) {
  const key = `${bucket}:${hashIdentifier(identifier)}`;
  const since = new Date(Date.now() - windowSec * 1000);
  const count = await db.rateLimitHit.count({ where: { key, createdAt: { gte: since } } });
  if (count >= max) return { ok: false as const, retryAfterSec: windowSec };
  await db.rateLimitHit.create({ data: { key } });
  return { ok: true as const };
}
