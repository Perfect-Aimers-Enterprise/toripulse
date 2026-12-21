import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { Flash } from "@/components/Flash";
import { getPopupSettings } from "@/lib/settings";
import { deleteCampaignAction, savePopupSettingsAction, continueSendingAction } from "@/lib/newsletter/admin-actions";
import type { SubscriberStatus } from "@prisma/client";

export const metadata = { title: "Newsletter" };
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const PAGE = 25;
const STATUSES: SubscriberStatus[] = ["ACTIVE", "PENDING", "UNSUBSCRIBED", "BOUNCED"];
const input = "rounded border border-tp-line px-2.5 py-1.5 text-sm";
const btn = "rounded border border-tp-line px-2.5 py-1 text-xs font-medium hover:bg-gray-50";

export default async function NewsletterAdmin({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string; error?: string; ok?: string }> }) {
  await requirePermission("newsletter.manage");
  const sp = await searchParams;
  const status = STATUSES.find((s) => s === sp.status);
  const q = (sp.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Number(sp.page) || 1);
  const where = { ...(status ? { status } : {}), ...(q ? { email: { contains: q, mode: "insensitive" as const } } : {}) };

  const [counts, subs, subTotal, campaigns, popup] = await Promise.all([
    db.newsletterSubscriber.groupBy({ by: ["status"], _count: true }),
    db.newsletterSubscriber.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE }),
    db.newsletterSubscriber.count({ where }),
    db.newsletterCampaign.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
    getPopupSettings(),
  ]);
  const stats = await db.newsletterDelivery.groupBy({ by: ["campaignId", "status"], where: { campaignId: { in: campaigns.map((c) => c.id) } }, _count: true });
  const n = (s: SubscriberStatus) => counts.find((c) => c.status === s)?._count ?? 0;
  const total = counts.reduce((a, c) => a + c._count, 0);
  const del = (id: string, st: string) => stats.find((x) => x.campaignId === id && x.status === st)?._count ?? 0;
  const pages = Math.max(1, Math.ceil(subTotal / PAGE));
  const qs = (p: number) => `?${new URLSearchParams({ ...(status ? { status } : {}), ...(q ? { q } : {}), page: String(p) })}`;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl font-bold">Newsletter</h1><Link href="/admin/newsletter/campaigns/new" className="rounded bg-tp-green px-4 py-2 text-sm font-semibold text-white">New newsletter</Link></div>
      <Flash error={sp.error} ok={sp.ok} />
      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([["Total subscribers", total], ["Active", n("ACTIVE")], ["Awaiting confirmation", n("PENDING")], ["Unsubscribed", n("UNSUBSCRIBED")]] as const).map(([l, v]) => (
          <div key={l} className="rounded border border-tp-line bg-white p-4"><div className="text-2xl font-bold">{v}</div><div className="text-sm text-tp-muted">{l}</div></div>
        ))}
      </div>

      <section className="mb-8"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Campaigns</h2>
        {campaigns.some((c) => c.status === "SENDING") && <form action={continueSendingAction}><button className="rounded border border-tp-green px-3 py-1.5 text-xs font-semibold text-tp-green">Continue sending</button></form>}</div>
        <div className="overflow-x-auto rounded border border-tp-line bg-white"><table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-tp-line bg-gray-50 text-xs uppercase text-tp-muted"><tr><th className="p-3">Subject</th><th className="p-3">Audience</th><th className="p-3">Status</th><th className="p-3">Delivered</th><th className="p-3">Failed</th><th className="p-3">Pending</th><th className="p-3">Actions</th></tr></thead>
          <tbody>
            {campaigns.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-tp-muted">No campaigns yet.</td></tr>}
            {campaigns.map((c) => (
              <tr key={c.id} className="border-b border-tp-line last:border-0">
                <td className="p-3 font-medium"><Link className="hover:underline" href={`/admin/newsletter/campaigns/${c.id}`}>{c.subject}</Link><div className="text-xs font-normal text-tp-muted">{(c.sentAt ?? c.scheduledFor ?? c.createdAt).toLocaleString("en-NG")}</div></td>
                <td className="p-3">{c.segment ?? "Everyone"}</td><td className="p-3">{c.status}</td>
                <td className="p-3">{del(c.id, "SENT")}</td><td className="p-3">{del(c.id, "FAILED")}</td><td className="p-3">{del(c.id, "PENDING")}</td>
                <td className="p-3">{["DRAFT", "SCHEDULED", "FAILED"].includes(c.status) && <form action={deleteCampaignAction}><input type="hidden" name="id" value={c.id} /><button className={`${btn} text-red-700`}>Delete</button></form>}</td>
              </tr>
            ))}
          </tbody></table></div>
        <p className="mt-2 text-xs text-tp-muted">Sends start immediately. Very large lists may need "Continue sending" (or finish at the daily job). Scheduled newsletters go out when the daily job runs, not at the exact minute. Delivery figures show emails accepted by your SMTP server. Open and click tracking is not enabled, to protect subscriber privacy.</p>
      </section>

      <section className="mb-8"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Subscribers</h2><a href="/api/admin/newsletter/export" className={btn}>Export CSV</a></div>
        <form className="mb-3 flex flex-wrap gap-2"><input name="q" defaultValue={q} placeholder="Search email" className={input} /><select name="status" defaultValue={status ?? ""} className={input}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select><button className={btn}>Filter</button></form>
        <div className="overflow-x-auto rounded border border-tp-line bg-white"><table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-tp-line bg-gray-50 text-xs uppercase text-tp-muted"><tr><th className="p-3">Email</th><th className="p-3">Status</th><th className="p-3">Topics</th><th className="p-3">Source</th><th className="p-3">Joined</th></tr></thead>
          <tbody>{subs.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-tp-muted">No subscribers match.</td></tr>}{subs.map((s) => <tr key={s.id} className="border-b border-tp-line last:border-0"><td className="p-3">{s.email}</td><td className="p-3">{s.status}</td><td className="p-3">{s.segments.length ? s.segments.join(", ") : "All"}</td><td className="p-3">{s.source ?? "—"}</td><td className="p-3 text-xs text-tp-muted">{s.createdAt.toLocaleDateString("en-NG")}</td></tr>)}</tbody></table></div>
        <div className="mt-3 flex items-center justify-between text-sm"><span className="text-tp-muted">{subTotal} subscriber{subTotal === 1 ? "" : "s"}</span><span className="flex gap-3">{page > 1 && <Link href={qs(page - 1)} className="text-tp-green">← Newer</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link href={qs(page + 1)} className="text-tp-green">Older →</Link>}</span></div>
      </section>

      <section className="max-w-xl rounded border border-tp-line bg-white p-4"><h2 className="mb-3 font-semibold">Subscription popup</h2>
        <form action={savePopupSettingsAction} className="space-y-3">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="enabled" defaultChecked={popup.enabled} /> Show the popup to visitors</label>
          <label className="block text-sm font-medium">Delay before showing (seconds, 5–300)<input name="delaySeconds" type="number" min={5} max={300} defaultValue={popup.delaySeconds} className={`${input} mt-1 w-full`} /></label>
          <label className="block text-sm font-medium">Heading<input name="heading" defaultValue={popup.heading} maxLength={100} className={`${input} mt-1 w-full`} /></label>
          <label className="block text-sm font-medium">Message<textarea name="message" defaultValue={popup.message} maxLength={300} rows={3} className={`${input} mt-1 w-full`} /></label>
          <button className="rounded bg-tp-green px-4 py-2 text-sm font-semibold text-white">Save popup settings</button>
          <p className="text-xs text-tp-muted">Visitors who close the popup aren't shown it again for 30 days; subscribers never see it.</p>
        </form></section>
    </>
  );
}
