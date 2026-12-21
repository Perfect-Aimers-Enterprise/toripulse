import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { lagosToday } from "@/lib/ads/dates";

export const dynamic = "force-dynamic";

const naira = (kobo: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" }).format(kobo / 100);

export default async function Overview() {
  const u = (await getSessionUser())!;
  const has = (k: string) => u.isOwner || u.permissions.has(k);

  // Every figure is a live query. Sections the user has no permission for are not computed or shown.
  const today = lagosToday();
  const [published, drafts, users, subscribers, comments, bookings, active, pending, revenue, views, recentPayments, recentActivity] = await Promise.all([
    has("article.view_all") ? db.article.count({ where: { status: { in: ["PUBLISHED", "SCHEDULED"] }, publishedAt: { lte: new Date() } } }) : null,
    has("article.view_all") ? db.article.count({ where: { status: { in: ["DRAFT", "IN_REVIEW"] } } }) : null,
    has("user.view") ? db.user.count({ where: { roleId: null } }) : null,
    has("newsletter.manage") ? db.newsletterSubscriber.count({ where: { status: "ACTIVE" } }) : null,
    has("comment.moderate") ? db.comment.count() : null,
    has("ads.manage") || has("finance.view") ? db.advertisementBooking.count() : null,
    has("ads.manage") ? db.advertisementBooking.count({ where: { status: { in: ["APPROVED", "ACTIVE"] }, startDate: { lte: today }, endDate: { gt: today } } }) : null,
    has("ads.manage") ? db.advertisementBooking.count({ where: { status: "AWAITING_APPROVAL" } }) : null,
    has("finance.view") ? db.payment.aggregate({ where: { status: "SUCCESS" }, _sum: { amountKobo: true } }) : null,
    has("analytics.view") ? db.article.aggregate({ _sum: { viewCount: true } }) : null,
    has("finance.view") ? db.payment.findMany({ where: { status: "SUCCESS" }, orderBy: { verifiedAt: "desc" }, take: 5, include: { booking: { include: { advertiser: true } } } }) : null,
    has("audit.view") ? db.auditLog.findMany({ where: { action: { startsWith: "article." } }, orderBy: { createdAt: "desc" }, take: 6, include: { actor: { select: { fullName: true } } } }) : null,
  ]);

  const cards: [string, string | number | null][] = [
    ["Published articles", published], ["Drafts", drafts], ["Registered readers", users],
    ["Active subscribers", subscribers], ["Article views", views ? views._sum.viewCount ?? 0 : null], ["Comments", comments], ["Ad bookings", bookings],
    ["Active campaigns", active], ["Pending campaigns", pending],
    ["Advertising revenue", revenue ? naira(revenue._sum.amountKobo ?? 0) : null],
  ];

  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">Overview</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.filter(([, v]) => v !== null).map(([label, v]) => (
          <div key={label} className="rounded border border-tp-line bg-white p-4">
            <div className="text-2xl font-bold">{v}</div>
            <div className="text-sm text-tp-muted">{label}</div>
          </div>
        ))}
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {recentPayments && <section><h2 className="mb-2 font-semibold">Recent transactions</h2><ul className="divide-y divide-tp-line rounded border border-tp-line bg-white text-sm">{recentPayments.length === 0 && <li className="p-4 text-tp-muted">No payments yet.</li>}{recentPayments.map((p) => <li key={p.id} className="flex justify-between gap-3 p-3"><span>{p.booking.advertiser.companyName}</span><span className="font-medium">{naira(p.amountKobo)}</span></li>)}</ul></section>}
        {recentActivity && <section><h2 className="mb-2 font-semibold">Recent editorial activity</h2><ul className="divide-y divide-tp-line rounded border border-tp-line bg-white text-sm">{recentActivity.length === 0 && <li className="p-4 text-tp-muted">No activity yet.</li>}{recentActivity.map((a) => <li key={a.id} className="p-3"><span className="font-mono text-xs">{a.action}</span><div className="text-xs text-tp-muted">{a.actor?.fullName ?? "System"} · {a.createdAt.toLocaleString("en-NG")}</div></li>)}</ul></section>}
      </div>
    </>
  );
}
