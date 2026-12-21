import { Suspense } from "react";
import Link from "next/link";
import { requirePermission } from "@/lib/auth/session";
import { getAnalytics } from "@/lib/analytics/report";
import { BarChart } from "@/components/admin/BarChart";
import { ga4Daily, searchConsoleTopQueries, googleConfigured } from "@/lib/google/client";

export const metadata = { title: "Analytics" };
export const dynamic = "force-dynamic";

const pct = (a: number, b: number) => (b > 0 ? `${((a / b) * 100).toFixed(2)}%` : "—");
function Table({ title, head, rows, empty = "No data yet." }: { title: string; head: string[]; rows: (string | number)[][]; empty?: string }) {
  return (
    <section><h2 className="mb-2 font-semibold">{title}</h2>
      <div className="overflow-x-auto rounded border border-tp-line bg-white"><table className="w-full text-left text-sm">
        <thead className="border-b border-tp-line bg-gray-50 text-xs uppercase text-tp-muted"><tr>{head.map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
        <tbody>{rows.length === 0 && <tr><td colSpan={head.length} className="p-5 text-center text-tp-muted">{empty}</td></tr>}{rows.map((r, i) => <tr key={i} className="border-b border-tp-line last:border-0">{r.map((c, j) => <td key={j} className="p-3">{typeof c === "number" ? c.toLocaleString("en-NG") : c}</td>)}</tr>)}</tbody></table></div></section>
  );
}

async function GoogleInsights({ days }: { days: number }) {
  if (!googleConfigured()) return <p className="rounded border border-dashed border-tp-line bg-white p-4 text-sm text-tp-muted">Google Analytics 4 and Search Console reports appear here once connected. See <code>docs/GOOGLE-SETUP.md</code>.</p>;
  const [ga, gsc] = await Promise.allSettled([ga4Daily(days), searchConsoleTopQueries(days)]);
  return (
    <div className="space-y-6">
      {ga.status === "rejected" ? <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-800">Google Analytics: {ga.reason instanceof Error ? ga.reason.message : "request failed"}</p>
        : ga.value ? <><BarChart title="GA4 active users per day" data={ga.value.map((d) => ({ label: d.date.slice(5), value: d.users }))} color="#1a73e8" /><p className="text-xs text-tp-muted">GA4 totals — users: {ga.value.reduce((a, d) => a + d.users, 0).toLocaleString()}, sessions: {ga.value.reduce((a, d) => a + d.sessions, 0).toLocaleString()}, page views: {ga.value.reduce((a, d) => a + d.views, 0).toLocaleString()}. GA4 only counts visitors who accepted analytics cookies, so it will be lower than the first-party figures above.</p></> : <p className="text-sm text-tp-muted">Set GA4_PROPERTY_ID to show Google Analytics data.</p>}
      {gsc.status === "rejected" ? <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-800">Search Console: {gsc.reason instanceof Error ? gsc.reason.message : "request failed"}</p>
        : gsc.value ? <Table title="Top Google search queries (Search Console)" head={["Query", "Clicks", "Impressions", "CTR", "Avg. position"]} rows={gsc.value.map((r) => [r.query, r.clicks, r.impressions, `${(r.ctr * 100).toFixed(1)}%`, r.position.toFixed(1)])} empty="No search data yet (it can take a few days to appear)." /> : <p className="text-sm text-tp-muted">Set GOOGLE_SEARCH_CONSOLE_SITE to show search queries.</p>}
    </div>
  );
}

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const me = await requirePermission("analytics.view");
  void me;
  const requested = (await searchParams).days;
  const days = ([7, 30, 90] as const).find((d) => String(d) === requested) ?? 30;
  const a = await getAnalytics(days);
  const totalSrc = a.sources.reduce((x, s) => x + s.n, 0);
  const totalDev = a.devices.reduce((x, s) => x + s.n, 0);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl font-bold">Analytics</h1>
        <div className="flex flex-wrap gap-2 text-sm">{[7, 30, 90].map((d) => <Link key={d} href={`?days=${d}`} className={`rounded px-3 py-1 ${d === days ? "bg-tp-ink text-white" : "border border-tp-line bg-white"}`}>{d} days</Link>)}
          {["daily", "articles", "ads"].map((r) => <a key={r} href={`/api/admin/analytics/export?report=${r}&days=${days}`} className="rounded border border-tp-line bg-white px-3 py-1 hover:bg-gray-50">CSV: {r}</a>)}</div></div>
      <p className="mb-6 max-w-3xl text-xs text-tp-muted">Measured by ToriPulse itself, without cookies. A visitor is counted once per day (the visitor code changes daily so people can't be tracked across days), so "visitors" below are daily visitors added up. Bots are excluded where detectable. Ad blockers and visitors with JavaScript off aren't counted, and nothing here is estimated.</p>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([["Page views", a.totalViews], ["Daily visitors (summed)", a.totalVisitorDays], ["New newsletter subscribers", a.signups], ["Active subscribers (total)", a.totalSubs]] as const).map(([l, v]) => <div key={l} className="rounded border border-tp-line bg-white p-4"><div className="text-2xl font-bold">{v.toLocaleString("en-NG")}</div><div className="text-sm text-tp-muted">{l}</div></div>)}
      </div>

      <div className="mb-8 grid gap-4 lg:grid-cols-2"><BarChart title="Page views per day" data={a.series.map((d) => ({ label: d.label, value: d.views }))} /><BarChart title="Visitors per day" data={a.series.map((d) => ({ label: d.label, value: d.visitors }))} color="#101810" /></div>

      <div className="mb-8 grid gap-6 lg:grid-cols-2">
        <Table title="Monthly visitors" head={["Month", "Page views", "Visitors (daily, summed)"]} rows={a.monthly.map((m) => [m.month, m.views, m.visitors])} />
        <Table title="Traffic sources (visits that started on the site)" head={["Source", "Visits", "Share"]} rows={a.sources.map((s) => [s.name, s.n, pct(s.n, totalSrc)])} />
        <Table title="Top referrers" head={["Site / campaign", "Visits"]} rows={a.referrers.map((r) => [r.name, r.n])} />
        <Table title="Device categories (visitor-days)" head={["Device", "Visitors", "Share"]} rows={a.devices.map((d) => [d.name, d.n, pct(d.n, totalDev)])} />
      </div>

      <div className="mb-8"><Table title="Popular articles and engagement" head={["Article", "Views (period)", "Likes (all-time)", "Comments (all-time)"]} rows={a.topArticles.map((t) => [t.title, t.views, t.likes, t.comments])} /></div>

      <div className="mb-8 space-y-4">
        <Table title="Advertisement performance" head={["Advertisement", "Placement", "Impressions", "Clicks", "CTR"]} rows={a.ads.map((x) => [x.title, x.slot, x.impressions, x.clicks, pct(x.clicks, x.impressions)])} />
        <p className="text-sm text-tp-muted"><strong>Advertising conversion:</strong> {a.paidBookings} paid booking{a.paidBookings === 1 ? "" : "s"} from {a.bookVisitors.toLocaleString()} booking-page visitor-day{a.bookVisitors === 1 ? "" : "s"} ({pct(a.paidBookings, a.bookVisitors)}). {(me.isOwner || me.permissions.has("finance.view")) && <>Revenue by slot, campaign and period is on the <Link href="/admin/revenue" className="text-tp-green underline">Revenue page</Link>.</>}</p>
      </div>

      <h2 className="mb-3 text-lg font-bold">Google reports</h2>
      <Suspense fallback={<p className="text-sm text-tp-muted">Loading Google data…</p>}><GoogleInsights days={days} /></Suspense>
    </>
  );
}
