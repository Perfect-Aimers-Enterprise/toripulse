import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { Flash } from "@/components/Flash";
import { splitIsOutOfSync } from "@/lib/payments/split";
import { validateShares } from "@/lib/payments/split-math";
import { addSubaccountAction, updateSubaccountAction, deleteSubaccountAction, applySplitAction } from "@/lib/payments/admin-actions";

export const metadata = { title: "Revenue split" };
export const dynamic = "force-dynamic";
const input = "w-full rounded border border-tp-line px-2.5 py-2 text-sm";

export default async function SplitPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requirePermission("payments.configure"); // Owner only
  const sp = await searchParams;
  const [subs, sync, history] = await Promise.all([
    db.paystackSubaccount.findMany({ orderBy: [{ isActive: "desc" }, { priority: "asc" }], include: { _count: { select: { allocations: true } } } }),
    splitIsOutOfSync(),
    db.splitConfigVersion.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
  ]);
  const active = subs.filter((s) => s.isActive);
  const total = active.reduce((n, s) => n + s.sharePercent, 0);
  const problem = validateShares(active);

  return (
    <>
      <h1 className="mb-2 text-2xl font-bold">Revenue split</h1>
      <p className="mb-4 max-w-3xl text-sm text-tp-muted">Advertising payments are divided between your Paystack subaccounts using a saved Paystack split. Create each subaccount in your Paystack dashboard first, then add its code here. Shares are whole percentages that must total 100%. Paystack fees are shared in proportion to each share. Only the Owner can change this.</p>
      <Flash error={sp.error} ok={sp.ok} />

      <div className={`mb-6 rounded border p-4 text-sm ${problem ? "border-red-200 bg-red-50 text-red-800" : sync.inSync ? "border-green-200 bg-green-50 text-tp-green-dark" : "border-yellow-200 bg-yellow-50 text-yellow-900"}`}>
        <p className="font-semibold">Active shares total {total}%{active.length === 0 ? " (no split: payments settle to your main Paystack account)" : ""}</p>
        {problem && <p>{problem}</p>}
        {!problem && !sync.inSync && <p>Your changes are saved here but NOT yet live. New payments still use the previous split{sync.current ? ` (${sync.current.splitCode})` : " (none)"} until you apply.</p>}
        {!problem && sync.inSync && <p>Live on Paystack{sync.current ? `: ${sync.current.splitCode}` : ": no split"}.</p>}
        <form action={applySplitAction} className="mt-3"><button disabled={!!problem || sync.inSync} className="rounded bg-tp-green px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Apply configuration to Paystack</button></form>
      </div>

      <div className="space-y-3">
        {subs.map((s) => (
          <form key={s.id} action={updateSubaccountAction} className="grid gap-3 rounded border border-tp-line bg-white p-4 md:grid-cols-[1.5fr_1.5fr_90px_90px_auto_auto] md:items-end">
            <input type="hidden" name="id" value={s.id} />
            <label className="text-xs font-semibold uppercase text-tp-muted">Label<input name="label" defaultValue={s.label} className={input} /></label>
            <div className="text-xs font-semibold uppercase text-tp-muted">Subaccount code<div className="mt-1 rounded bg-gray-50 px-2.5 py-2 font-mono text-sm font-normal text-tp-ink">{s.subaccountCode}</div></div>
            <label className="text-xs font-semibold uppercase text-tp-muted">Share %<input name="sharePercent" type="number" min={1} max={100} step={1} defaultValue={s.sharePercent} className={input} /></label>
            <label className="text-xs font-semibold uppercase text-tp-muted">Priority<input name="priority" type="number" min={0} max={100} defaultValue={s.priority} className={input} /></label>
            <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={s.isActive} /> Active</label>
            <div className="flex gap-2 pb-0.5"><button className="rounded border border-tp-line px-3 py-2 text-xs font-semibold hover:bg-gray-50">Save</button>{s._count.allocations === 0 && <button formAction={deleteSubaccountAction} className="rounded border border-tp-line px-3 py-2 text-xs text-red-700">Delete</button>}</div>
          </form>
        ))}
        {subs.length === 0 && <p className="text-sm text-tp-muted">No subaccounts yet.</p>}
      </div>

      <section className="mt-8 max-w-3xl rounded border border-tp-line bg-white p-4"><h2 className="mb-3 font-semibold">Add subaccount</h2>
        <form action={addSubaccountAction} className="grid gap-3 md:grid-cols-4">
          <label className="text-xs font-semibold uppercase text-tp-muted md:col-span-2">Label (who is this?)<input name="label" required className={input} /></label>
          <label className="text-xs font-semibold uppercase text-tp-muted md:col-span-2">Paystack subaccount code<input name="subaccountCode" required placeholder="ACCT_xxxxxxxxxx" pattern="ACCT_[A-Za-z0-9]+" className={`${input} font-mono`} /></label>
          <label className="text-xs font-semibold uppercase text-tp-muted">Share % (whole number)<input name="sharePercent" type="number" min={1} max={100} step={1} required className={input} /></label>
          <label className="text-xs font-semibold uppercase text-tp-muted">Priority (lowest gets rounding)<input name="priority" type="number" min={0} max={100} defaultValue={0} className={input} /></label>
          <button className="rounded bg-tp-green px-4 py-2 text-sm font-semibold text-white md:col-span-4 md:w-fit">Verify with Paystack &amp; add</button>
        </form></section>

      {history.length > 0 && <section className="mt-8"><h2 className="mb-2 font-semibold">Recent split versions</h2><ul className="text-sm text-tp-muted">{history.map((h) => <li key={h.id}>{h.splitCode} · {h.createdAt.toLocaleString("en-NG")}{h.isCurrent && " · current"}</li>)}</ul></section>}
    </>
  );
}
