import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { naira } from "@/lib/ads/dates";

export const metadata = { title: "Revenue" };
export const dynamic = "force-dynamic";

const th = "p-3";
function Table({ title, head, rows, empty }: { title: string; head: string[]; rows: (string | number)[][]; empty: string }) {
  return (
    <section className="mb-8"><h2 className="mb-2 font-semibold">{title}</h2>
      <div className="overflow-x-auto rounded border border-tp-line bg-white"><table className="w-full min-w-[420px] text-left text-sm">
        <thead className="border-b border-tp-line bg-gray-50 text-xs uppercase text-tp-muted"><tr>{head.map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
        <tbody>{rows.length === 0 && <tr><td colSpan={head.length} className="p-5 text-center text-tp-muted">{empty}</td></tr>}{rows.map((r, i) => <tr key={i} className="border-b border-tp-line last:border-0">{r.map((c, j) => <td key={j} className="p-3">{c}</td>)}</tr>)}</tbody></table></div></section>
  );
}

export default async function RevenuePage() {
  const me = await requirePermission("finance.view");
  const [all, month, byMonth, bySlot, byCampaign, bySub] = await Promise.all([
    db.payment.aggregate({ where: { status: "SUCCESS" }, _sum: { amountKobo: true }, _count: true }),
    db.$queryRaw<{ total: bigint | null }[]>`SELECT SUM("amountKobo")::bigint AS total FROM "Payment" WHERE status = 'SUCCESS' AND date_trunc('month', "verifiedAt" AT TIME ZONE 'Africa/Lagos') = date_trunc('month', now() AT TIME ZONE 'Africa/Lagos')`,
    db.$queryRaw<{ m: string; total: bigint; n: bigint }[]>`SELECT to_char(date_trunc('month', "verifiedAt" AT TIME ZONE 'Africa/Lagos'), 'YYYY-MM') AS m, SUM("amountKobo")::bigint AS total, COUNT(*)::bigint AS n FROM "Payment" WHERE status = 'SUCCESS' GROUP BY 1 ORDER BY 1 DESC LIMIT 12`,
    db.$queryRaw<{ code: string; name: string; total: bigint; n: bigint }[]>`SELECT s.code, s.name, SUM(p."amountKobo")::bigint AS total, COUNT(*)::bigint AS n FROM "Payment" p JOIN "AdvertisementBooking" b ON b.id = p."bookingId" JOIN "AdvertisementSlot" s ON s.id = b."slotId" WHERE p.status = 'SUCCESS' GROUP BY s.code, s.name ORDER BY total DESC`,
    db.$queryRaw<{ reference: string; company: string; slot: string; total: bigint }[]>`SELECT b.reference, a."companyName" AS company, s.name AS slot, SUM(p."amountKobo")::bigint AS total FROM "Payment" p JOIN "AdvertisementBooking" b ON b.id = p."bookingId" JOIN "Advertiser" a ON a.id = b."advertiserId" JOIN "AdvertisementSlot" s ON s.id = b."slotId" WHERE p.status = 'SUCCESS' GROUP BY b.reference, a."companyName", s.name ORDER BY total DESC LIMIT 15`,
    db.$queryRaw<{ label: string; code: string; total: bigint }[]>`SELECT sa.label, sa."subaccountCode" AS code, SUM(al."amountKobo")::bigint AS total FROM "PaymentAllocation" al JOIN "PaystackSubaccount" sa ON sa.id = al."subaccountId" JOIN "Payment" p ON p.id = al."paymentId" WHERE p.status = 'SUCCESS' GROUP BY sa.label, sa."subaccountCode" ORDER BY total DESC`,
  ]);
  const n = (v: bigint | number | null | undefined) => Number(v ?? 0);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl font-bold">Revenue</h1>{(me.isOwner || me.permissions.has("finance.reports")) && <a href="/api/admin/payments/export" className="rounded border border-tp-line px-3 py-1.5 text-sm font-medium hover:bg-gray-50">Export payments CSV</a>}</div>
      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <div className="rounded border border-tp-line bg-white p-4"><div className="text-2xl font-bold">{naira(all._sum.amountKobo ?? 0)}</div><div className="text-sm text-tp-muted">All-time advertising revenue</div></div>
        <div className="rounded border border-tp-line bg-white p-4"><div className="text-2xl font-bold">{naira(n(month[0]?.total))}</div><div className="text-sm text-tp-muted">This month</div></div>
        <div className="rounded border border-tp-line bg-white p-4"><div className="text-2xl font-bold">{all._count}</div><div className="text-sm text-tp-muted">Successful payments</div></div>
      </div>
      <p className="mb-6 text-xs text-tp-muted">Figures are gross payment amounts confirmed by Paystack. Paystack fees and refunds are not deducted; refunded payments are excluded.</p>
      <Table title="Revenue by month" head={["Month", "Payments", "Revenue"]} rows={byMonth.map((r) => [r.m, n(r.n), naira(n(r.total))])} empty="No revenue yet." />
      <Table title="Revenue by advertising slot" head={["Placement", "Payments", "Revenue"]} rows={bySlot.map((r) => [r.name, n(r.n), naira(n(r.total))])} empty="No revenue yet." />
      <Table title="Top campaigns" head={["Reference", "Advertiser", "Placement", "Revenue"]} rows={byCampaign.map((r) => [r.reference, r.company, r.slot, naira(n(r.total))])} empty="No campaigns yet." />
      {bySub.length > 0 && <Table title="Allocated by subaccount (before Paystack fees)" head={["Subaccount", "Code", "Allocated"]} rows={bySub.map((r) => [r.label, r.code, naira(n(r.total))])} empty="" />}
    </>
  );
}
