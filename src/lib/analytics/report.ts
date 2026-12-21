import "server-only";
import { db } from "@/lib/db";
import { addDays, isoDay, lagosToday } from "@/lib/ads/dates";

const n = (v: bigint | number | null | undefined) => Number(v ?? 0);

/** All figures come from our own tables. Nothing is estimated or filled in. */
export async function getAnalytics(days: number) {
  const today = lagosToday();
  const since = addDays(today, -(days - 1));

  const [daily, monthly, sources, referrers, devices, topArticles, signups, totalSubs, ads, bookPageVisitors, paid] = await Promise.all([
    db.$queryRaw<{ day: Date; views: bigint; visitors: bigint }[]>`SELECT day, COUNT(*)::bigint AS views, COUNT(DISTINCT "visitorHash")::bigint AS visitors FROM "PageView" WHERE day >= ${since}::date GROUP BY day ORDER BY day`,
    db.$queryRaw<{ m: string; views: bigint; visitors: bigint }[]>`SELECT to_char(t.m, 'YYYY-MM') AS m, SUM(t.views)::bigint AS views, SUM(t.v)::bigint AS visitors FROM (SELECT date_trunc('month', day) AS m, COUNT(*) AS views, COUNT(DISTINCT "visitorHash") AS v FROM "PageView" GROUP BY date_trunc('month', day), day) t GROUP BY t.m ORDER BY t.m DESC LIMIT 12`,
    db.$queryRaw<{ source: string; n: bigint }[]>`SELECT source, COUNT(*)::bigint AS n FROM "PageView" WHERE day >= ${since}::date AND source <> 'internal' GROUP BY source ORDER BY n DESC`,
    db.$queryRaw<{ detail: string; n: bigint }[]>`SELECT "sourceDetail" AS detail, COUNT(*)::bigint AS n FROM "PageView" WHERE day >= ${since}::date AND source <> 'internal' AND "sourceDetail" IS NOT NULL GROUP BY 1 ORDER BY n DESC LIMIT 10`,
    db.$queryRaw<{ device: string; n: bigint }[]>`SELECT device, COUNT(DISTINCT ("visitorHash", day))::bigint AS n FROM "PageView" WHERE day >= ${since}::date GROUP BY device ORDER BY n DESC`,
    db.$queryRaw<{ id: string; title: string; slug: string; views: bigint; likes: number; comments: number }[]>`SELECT a.id, a.title, a.slug, SUM(v.views)::bigint AS views, a."likeCount" AS likes, a."commentCount" AS comments FROM "ArticleDailyView" v JOIN "Article" a ON a.id = v."articleId" WHERE v.day >= ${since}::date GROUP BY a.id ORDER BY views DESC LIMIT 10`,
    db.newsletterSubscriber.count({ where: { verifiedAt: { gte: since } } }),
    db.newsletterSubscriber.count({ where: { status: "ACTIVE" } }),
    db.$queryRaw<{ title: string; slot: string; impressions: bigint; clicks: bigint }[]>`SELECT a.title, s.name AS slot, SUM(d.impressions)::bigint AS impressions, SUM(d.clicks)::bigint AS clicks FROM "AdvertisementDailyStat" d JOIN "Advertisement" a ON a.id = d."advertisementId" JOIN "AdvertisementBooking" b ON b.id = a."bookingId" JOIN "AdvertisementSlot" s ON s.id = b."slotId" WHERE d.day >= ${since}::date GROUP BY a.title, s.name ORDER BY impressions DESC LIMIT 15`,
    db.$queryRaw<{ v: bigint }[]>`SELECT COUNT(DISTINCT ("visitorHash", day))::bigint AS v FROM "PageView" WHERE day >= ${since}::date AND path LIKE '/advertise/book%'`,
    db.payment.count({ where: { status: "SUCCESS", verifiedAt: { gte: since } } }),
  ]);

  const byDay = new Map<string, { views: bigint; visitors: bigint }>(daily.map((d) => [isoDay(d.day), d] as const));
  const series = Array.from({ length: days }, (_, i) => {
    const key = isoDay(addDays(since, i));
    const d = byDay.get(key);
    return { date: key, label: key.slice(5), views: n(d?.views), visitors: n(d?.visitors) };
  });
  const totalViews = series.reduce((a, d) => a + d.views, 0);
  return {
    since, series, totalViews,
    totalVisitorDays: series.reduce((a, d) => a + d.visitors, 0),
    monthly: monthly.map((m) => ({ month: m.m, views: n(m.views), visitors: n(m.visitors) })),
    sources: sources.map((s) => ({ name: s.source, n: n(s.n) })),
    referrers: referrers.map((r) => ({ name: r.detail, n: n(r.n) })),
    devices: devices.map((d) => ({ name: d.device, n: n(d.n) })),
    topArticles: topArticles.map((a) => ({ ...a, views: n(a.views) })),
    signups, totalSubs,
    ads: ads.map((a) => ({ ...a, impressions: n(a.impressions), clicks: n(a.clicks) })),
    bookVisitors: n(bookPageVisitors[0]?.v), paidBookings: paid,
  };
}
