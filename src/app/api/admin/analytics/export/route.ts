import { getSessionUser } from "@/lib/auth/session";
import { getAnalytics } from "@/lib/analytics/report";
import { logAudit } from "@/lib/admin/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const cell = (v: unknown) => { let s = v == null ? "" : String(v); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };

export async function GET(req: Request) {
  const u = await getSessionUser();
  if (!u || !(u.isOwner || u.permissions.has("analytics.view"))) return new Response("Forbidden", { status: 403 });
  const sp = new URL(req.url).searchParams;
  const days = [7, 30, 90].includes(Number(sp.get("days"))) ? Number(sp.get("days")) : 30;
  const report = sp.get("report") ?? "daily";
  const a = await getAnalytics(days);
  let head: string[], rows: unknown[][];
  if (report === "articles") { head = ["article", "slug", "views_in_period", "likes_total", "comments_total"]; rows = a.topArticles.map((t) => [t.title, t.slug, t.views, t.likes, t.comments]); }
  else if (report === "ads") { head = ["advertisement", "placement", "impressions", "clicks", "ctr_percent"]; rows = a.ads.map((x) => [x.title, x.slot, x.impressions, x.clicks, x.impressions ? ((x.clicks / x.impressions) * 100).toFixed(2) : ""]); }
  else { head = ["date", "page_views", "visitors"]; rows = a.series.map((d) => [d.date, d.views, d.visitors]); }
  await logAudit(u.id, "analytics.export", undefined, undefined, { report, days });
  return new Response([head.join(","), ...rows.map((r) => r.map(cell).join(","))].join("\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="toripulse-${report}-${days}d.csv"`, "Cache-Control": "no-store" } });
}
