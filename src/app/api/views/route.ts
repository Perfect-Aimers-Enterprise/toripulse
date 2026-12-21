import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i;

export async function POST(req: Request) {
  if (BOT.test(req.headers.get("user-agent") ?? "")) return new NextResponse(null, { status: 204 });
  const body = z.object({ articleId: z.string().min(1).max(40) }).safeParse(await req.json().catch(() => null));
  if (!body.success) return new NextResponse(null, { status: 400 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("view", `${ip}:${body.data.articleId}`, 3, 3600)).ok) return new NextResponse(null, { status: 204 });

  const art = await db.article.findFirst({ where: { id: body.data.articleId, status: { in: ["PUBLISHED", "SCHEDULED"] }, publishedAt: { lte: new Date() } }, select: { id: true } });
  if (!art) return new NextResponse(null, { status: 404 });

  const day = new Date(new Date().toISOString().slice(0, 10));
  await db.$transaction([
    db.article.update({ where: { id: art.id }, data: { viewCount: { increment: 1 } } }),
    db.articleDailyView.upsert({ where: { articleId_day: { articleId: art.id, day } }, update: { views: { increment: 1 } }, create: { articleId: art.id, day, views: 1 } }),
  ]);
  return new NextResponse(null, { status: 204 });
}
