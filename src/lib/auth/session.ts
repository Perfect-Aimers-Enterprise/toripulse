import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import type { PermissionKey } from "@/lib/permissions";

const COOKIE = "tp_session";
const MAX_AGE = 60 * 60 * 24 * 7;

const key = () => {
  const s = process.env.NEXTAUTH_SECRET;
  if (!s || s.length < 32) throw new Error("NEXTAUTH_SECRET must be set (32+ chars).");
  return new TextEncoder().encode(s);
};

export async function createSession(userId: string) {
  const token = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  isOwner: boolean;
  permissions: ReadonlySet<string>;
};

/** Always re-reads the user and role from the DB so revoked permissions apply immediately. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    const user = await db.user.findUnique({
      where: { id: String(payload.sub) },
      include: { staffProfile: true, role: { include: { permissions: { include: { permission: true } } } } },
    });
    if (!user || user.status !== "ACTIVE") return null;
    if (user.staffProfile?.suspendedAt) return null;
    // Sessions issued before the last password change are no longer valid.
    if (user.passwordChangedAt && (payload.iat ?? 0) < Math.floor(user.passwordChangedAt.getTime() / 1000)) return null;
    const perms = new Set(user.role?.permissions.map((rp) => rp.permission.key) ?? []);
    return { id: user.id, email: user.email, fullName: user.fullName, isOwner: user.isOwner, permissions: perms };
  } catch {
    return null;
  }
}

export class ForbiddenError extends Error {}

/** Use at the top of every admin server action / route handler. Owner bypass is explicit. */
export async function requirePermission(perm: PermissionKey): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u) throw new ForbiddenError("Not authenticated");
  if (u.isOwner || u.permissions.has(perm)) return u;
  throw new ForbiddenError(`Missing permission: ${perm}`);
}
