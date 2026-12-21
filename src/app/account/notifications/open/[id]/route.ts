import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

export const runtime = "nodejs";

/** Marks one of the signed-in reader's notifications as read, then sends them to it. Same-site links only. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await getSessionUser();
  if (!u) return NextResponse.redirect(new URL("/login", req.url));
  const n = await db.notification.findFirst({ where: { id: (await params).id, userId: u.id }, select: { id: true, href: true } });
  if (!n) return NextResponse.redirect(new URL("/account/notifications", req.url));
  await db.notification.update({ where: { id: n.id }, data: { readAt: new Date() } });
  const href = n.href && n.href.startsWith("/") && !n.href.startsWith("//") ? n.href : n.href && /^https:\/\//.test(n.href) ? n.href : "/account/notifications";
  return NextResponse.redirect(href.startsWith("/") ? new URL(href, req.url) : href);
}
