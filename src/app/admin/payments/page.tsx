import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { naira } from "@/lib/ads/dates";
import type { PaymentStatus } from "@prisma/client";

export const metadata = { title: "Payments" };
export const dynamic = "force-dynamic";
const PAGE = 25;
const STATUSES: PaymentStatus[] = ["SUCCESS", "INITIALIZED", "FAILED", "ABANDONED", "REFUNDED"];

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const me = await requirePermission("finance.view");
  const sp = await searchParams;
  const status = STATUSES.find((s) => s === sp.status);
  const page = Math.max(1, Number(sp.page) || 1);
  const where = status ? { status } : {};
  const [total, rows] = await Promise.all([db.payment.count({ where }), db.payment.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { booking: { include: { advertiser: true, slot: true } } } })]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const qs = (p: number) => `?${new URLSearchParams({ ...(status ? { status } : {}), page: String(p) })}`;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl font-bold">Payments</h1>
        <span className="flex gap-2">{(me.isOwner || me.permissions.has("finance.reports")) && <a href="/api/admin/payments/export" className="rounded border border-tp-line px-3 py-1.5 text-sm font-medium hover:bg-gray-50">Export CSV</a>}{me.isOwner && <Link href="/admin/payments/split" className="rounded border border-tp-line px-3 py-1.5 text-sm font-medium hover:bg-gray-50">Revenue split</Link>}</span></div>
      <div className="mb-4 flex flex-wrap gap-2 text-sm"><Link href="/admin/payments" className={`rounded px-3 py-1 ${!status ? "bg-tp-ink text-white" : "border border-tp-line bg-white"}`}>All</Link>{STATUSES.map((s) => <Link key={s} href={`?status=${s}`} className={`rounded px-3 py-1 ${status === s ? "bg-tp-ink text-white" : "border border-tp-line bg-white"}`}>{s.toLowerCase()}</Link>)}</div>
      <div className="overflow-x-auto rounded border border-tp-line bg-white"><table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-tp-line bg-gray-50 text-xs uppercase text-tp-muted"><tr><th className="p-3">Reference</th><th className="p-3">Advertiser</th><th className="p-3">Placement</th><th className="p-3">Amount</th><th className="p-3">Status</th><th className="p-3">Date</th></tr></thead>
        <tbody>{rows.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-tp-muted">No payments yet.</td></tr>}
          {rows.map((p) => <tr key={p.id} className="border-b border-tp-line last:border-0"><td className="p-3 font-mono text-xs">{p.reference}</td><td className="p-3">{p.booking.advertiser.companyName}</td><td className="p-3">{p.booking.slot.name}</td><td className="p-3">{naira(p.amountKobo)}</td><td className="p-3">{p.status.toLowerCase()}</td><td className="p-3 text-xs text-tp-muted">{(p.verifiedAt ?? p.createdAt).toLocaleString("en-NG")}</td></tr>)}</tbody></table></div>
      <div className="mt-4 flex items-center justify-between text-sm"><span className="text-tp-muted">{total} payment{total === 1 ? "" : "s"}</span><span className="flex gap-3">{page > 1 && <Link href={qs(page - 1)} className="text-tp-green">← Newer</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link href={qs(page + 1)} className="text-tp-green">Older →</Link>}</span></div>
    </>
  );
}
