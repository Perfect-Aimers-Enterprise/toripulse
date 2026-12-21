import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { processCampaigns } from "@/lib/newsletter/service";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret ?? ""}`);
  if (!secret || got.length !== want.length || !timingSafeEqual(got, want)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await processCampaigns(45_000);
  return NextResponse.json({ ok: true });
}
