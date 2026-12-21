import { NextResponse } from "next/server";
import { createHash, createHmac } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { lagosToday } from "@/lib/ads/dates";
import { classifySource, deviceFromUA, normalizePath } from "@/lib/analytics/classify";

export const runtime = "nodejs";
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python-requests/i;
const schema = z.object({ path: z.string().max(300), referrer: z.string().max(300).optional(), utmSource: z.string().max(60).optional(), utmMedium: z.string().max(60).optional(), internal: z.boolean().optional() });

export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  if (!ua || BOT.test(ua)) return new NextResponse(null, { status: 204 });
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) return new NextResponse(null, { status: 400 });
  const path = normalizePath(body.data.path);
  if (!path) return new NextResponse(null, { status: 204 });

  const day = lagosToday();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  // The salt changes daily, so the hash can't link a visitor across days; neither IP nor UA is stored.
  const salt = createHmac("sha256", process.env.NEXTAUTH_SECRET ?? "").update(day.toISOString().slice(0, 10)).digest("hex");
  const visitorHash = createHash("sha256").update(`${salt}|${ip}|${ua}`).digest("hex").slice(0, 32);

  let referrerHost: string | null = null;
  try { referrerHost = body.data.referrer ? new URL(body.data.referrer).hostname : null; } catch { /* ignore */ }
  const { source, detail } = classifySource({ referrerHost, ownHost: new URL(req.url).hostname, utmSource: body.data.utmSource, utmMedium: body.data.utmMedium, internal: body.data.internal });

  await db.pageView.create({ data: { day, path, visitorHash, source, sourceDetail: detail, device: deviceFromUA(ua) } });
  return new NextResponse(null, { status: 204 });
}
