import "server-only";
import { randomBytes, createHash } from "node:crypto";
import { db } from "@/lib/db";
import type { TokenType } from "@prisma/client";

const sha = (t: string) => createHash("sha256").update(t).digest("hex");
const TTL: Record<TokenType, number> = { EMAIL_VERIFICATION: 24 * 3600e3, PASSWORD_RESET: 3600e3, STAFF_INVITE: 72 * 3600e3 };

/** Only the hash is stored; the raw token exists solely in the emailed link. */
export async function issueToken(userId: string, type: TokenType) {
  const raw = randomBytes(32).toString("base64url");
  await db.authToken.updateMany({ where: { userId, type, usedAt: null }, data: { usedAt: new Date() } });
  await db.authToken.create({ data: { userId, type, tokenHash: sha(raw), expiresAt: new Date(Date.now() + TTL[type]) } });
  return raw;
}

/** Atomically consumes a token; returns the userId or null. Single-use. */
export async function consumeToken(raw: string, type: TokenType) {
  const hash = sha(raw);
  const res = await db.authToken.updateMany({
    where: { tokenHash: hash, type, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  if (res.count !== 1) return null;
  return (await db.authToken.findUnique({ where: { tokenHash: hash } }))?.userId ?? null;
}
