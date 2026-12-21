import { db } from "@/lib/db";

export const runtime = "nodejs";

/** RFC 8058 one-click unsubscribe (mail clients POST here from the List-Unsubscribe header). */
export async function POST(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  if (!token) return new Response(null, { status: 400 });
  await db.newsletterSubscriber.updateMany({ where: { unsubscribeToken: token, status: { not: "UNSUBSCRIBED" } }, data: { status: "UNSUBSCRIBED", unsubscribedAt: new Date() } });
  return new Response(null, { status: 200 });
}
