import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { naira } from "@/lib/ads/dates";

export const metadata = { title: "Advertisers" };
export const dynamic = "force-dynamic";

export default async function AdvertisersPage() {
  const me = await requirePermission("ads.manage");
  const canMoney = me.isOwner || me.permissions.has("finance.view");
  const advertisers = await db.advertiser.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { bookings: { select: { id: true, payments: { where: { status: "SUCCESS" }, select: { amountKobo: true } } } } } });
  // Same company booking twice creates two rows; group by email so each business appears once.
  const byEmail = new Map<string, { name: string; contact: string; email: string; phone: string; bookings: number; paid: number }>();
  for (const a of advertisers) {
    const g = byEmail.get(a.email) ?? { name: a.companyName, contact: a.contactName, email: a.email, phone: a.phone, bookings: 0, paid: 0 };
    g.bookings += a.bookings.length; g.paid += a.bookings.reduce((n, b) => n + b.payments.reduce((m, p) => m + p.amountKobo, 0), 0);
    byEmail.set(a.email, g);
  }
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">Advertisers</h1>
      <div className="overflow-x-auto rounded border border-tp-line bg-white"><table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-tp-line bg-gray-50 text-xs uppercase text-tp-muted"><tr><th className="p-3">Company</th><th className="p-3">Contact</th><th className="p-3">Phone</th><th className="p-3">Bookings</th>{canMoney && <th className="p-3">Total paid</th>}</tr></thead>
        <tbody>{byEmail.size === 0 && <tr><td colSpan={5} className="p-6 text-center text-tp-muted">No advertisers yet.</td></tr>}
          {[...byEmail.values()].map((g) => <tr key={g.email} className="border-b border-tp-line last:border-0"><td className="p-3 font-medium">{g.name}</td><td className="p-3">{g.contact}<div className="text-xs text-tp-muted">{g.email}</div></td><td className="p-3">{g.phone}</td><td className="p-3">{g.bookings}</td>{canMoney && <td className="p-3">{naira(g.paid)}</td>}</tr>)}</tbody></table></div>
    </>
  );
}
