import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const HEADERS = { "Cache-Control": "private, no-store", Vary: "Cookie" };

/** Tiny per-visitor status used by cached pages. Never cached, never shared. */
export async function GET(req: Request) {
  const u = await getSessionUser();
  if (!u) return NextResponse.json({ signedIn: false }, { headers: HEADERS });
  const articleId = new URL(req.url).searchParams.get("article")?.slice(0, 40);
  const [unread, liked] = await Promise.all([
    db.notification.count({ where: { userId: u.id, readAt: null } }),
    articleId ? db.articleLike.findUnique({ where: { userId_articleId: { userId: u.id, articleId } }, select: { userId: true } }) : null,
  ]);
  return NextResponse.json({ signedIn: true, name: u.fullName, unread, staff: u.isOwner || u.permissions.size > 0, ...(articleId ? { liked: !!liked } : {}) }, { headers: HEADERS });
}
