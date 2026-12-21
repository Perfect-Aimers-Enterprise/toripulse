import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { Flash } from "@/components/Flash";
import { fmtDay, lagosToday, naira } from "@/lib/ads/dates";
import type { BookingStatus } from "@prisma/client";

export const metadata = { title: "Advertising" };
export const dynamic = "force-dynamic";

const PAGE = 25;
const STATUSES: BookingStatus[] = ["AWAITING_APPROVAL", "CORRECTION_REQUESTED", "APPROVED", "ACTIVE", "PAUSED", "REJECTED", "EXPIRED", "REFUNDED", "PENDING_PAYMENT"];

export default async function AdvertisingPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string; error?: string; ok?: string }> }) {
  const me = await requirePermission("ads.manage");
  const sp = await searchParams;
  const status = STATUSES.find((s) => s === sp.status);
  const page = Math.max(1, Number(sp.page) || 1);
  const today = lagosToday();
  const where = status ? { status } : {};
  const canSeeMoney = me.isOwner || me.permissions.has("finance.view");

  const [total, rows, all, live, pending, revenue] = await Promise.all([
    db.advertisementBooking.count({ where }),
    db.advertisementBooking.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { advertiser: true, slot: true, payments: { select: { status: true } } } }),
    db.advertisementBooking.count(),
    db.advertisementBooking.count({ where: { status: { in: ["APPROVED", "ACTIVE"] }, startDate: { lte: today }, endDate: { gt: today } } }),
    db.advertisementBooking.count({ where: { status: "AWAITING_APPROVAL" } }),
    canSeeMoney ? db.payment.aggregate({ where: { status: "SUCCESS" }, _sum: { amountKobo: true } }) : null,
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const qs = (p: number) => `?${new URLSearchParams({ ...(status ? { status } : {}), page: String(p) })}`;
  const cards: [string, string | number][] = [["Total bookings", all], ["Live campaigns", live], ["Awaiting approval", pending], ...(revenue ? [["Advertising revenue", naira(revenue._sum.amountKobo ?? 0)] as [string, string]] : [])];

  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Advertising bookings</h1>
      <Flash error={sp.error} ok={sp.ok} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">{cards.map(([l, v]) => <div key={l} className="rounded border border-tp-line bg-white p-4"><div className="text-2xl font-bold">{v}</div><div className="text-sm text-tp-muted">{l}</div></div>)}</div>
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href="/admin/advertising" className={`rounded px-3 py-1 ${!status ? "bg-tp-ink text-white" : "border border-tp-line bg-white"}`}>All</Link>
        {STATUSES.map((s) => <Link key={s} href={`?status=${s}`} className={`rounded px-3 py-1 ${status === s ? "bg-tp-ink text-white" : "border border-tp-line bg-white"}`}>{s.replace(/_/g, " ").toLowerCase()}</Link>)}
      </div>
      <div className="overflow-x-auto rounded border border-tp-line bg-white"><table className="w-full min-w-[820px] text-left text-sm">
        <thead className="border-b border-tp-line bg-gray-50 text-xs uppercase text-tp-muted"><tr><th className="p-3">Reference</th><th className="p-3">Advertiser</th><th className="p-3">Placement</th><th className="p-3">Dates</th><th className="p-3">Total</th><th className="p-3">Payment</th><th className="p-3">Status</th></tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-tp-muted">No bookings yet.</td></tr>}
          {rows.map((b) => (
            <tr key={b.id} className="border-b border-tp-line last:border-0">
              <td className="p-3"><Link href={`/admin/advertising/${b.id}`} className="font-medium text-tp-green hover:underline">{b.reference}</Link></td>
              <td className="p-3">{b.advertiser.companyName}<div className="text-xs text-tp-muted">{b.advertiser.email}</div></td>
              <td className="p-3">{b.slot.name}</td>
              <td className="p-3 text-xs">{fmtDay(b.startDate)} – {fmtDay(new Date(b.endDate.getTime() - 86400000))}</td>
              <td className="p-3">{naira(b.totalKobo)}</td>
              <td className="p-3">{b.payments.some((p) => p.status === "SUCCESS") ? "Paid" : b.payments[0]?.status.toLowerCase() ?? "—"}</td>
              <td className="p-3">{b.status.replace(/_/g, " ").toLowerCase()}{b.adminNotes?.startsWith("DATE CONFLICT") && <span className="ml-1 rounded bg-red-100 px-1.5 py-0.5 text-xs font-semibold text-red-800">conflict</span>}</td>
            </tr>
          ))}
        </tbody></table></div>
      <div className="mt-4 flex items-center justify-between text-sm"><span className="text-tp-muted">{total} booking{total === 1 ? "" : "s"}</span><span className="flex gap-3">{page > 1 && <Link href={qs(page - 1)} className="text-tp-green">← Newer</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link href={qs(page + 1)} className="text-tp-green">Older →</Link>}</span></div>
    </>
  );
}
