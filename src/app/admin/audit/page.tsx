import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";

export const metadata = { title: "Security & audit log" };
export const dynamic = "force-dynamic";
const PAGE = 50;

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ page?: string; action?: string }> }) {
  await requirePermission("audit.view");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const action = (sp.action ?? "").trim().slice(0, 60);
  const where = action ? { action: { startsWith: action } } : {};
  const [total, rows] = await Promise.all([db.auditLog.count({ where }), db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { actor: { select: { fullName: true, email: true } } } })]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const qs = (p: number) => `?${new URLSearchParams({ ...(action ? { action } : {}), page: String(p) })}`;
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Security &amp; audit log</h1>
      <form className="mb-4 flex gap-2"><input name="action" defaultValue={action} placeholder="Filter by action, e.g. ads. or staff." className="w-72 rounded border border-tp-line px-3 py-1.5 text-sm" /><button className="rounded border border-tp-line px-3 py-1.5 text-sm">Filter</button></form>
      <div className="overflow-x-auto rounded border border-tp-line bg-white"><table className="w-full min-w-[720px] text-left text-sm">
        <thead className="border-b border-tp-line bg-gray-50 text-xs uppercase text-tp-muted"><tr><th className="p-3">When</th><th className="p-3">Who</th><th className="p-3">Action</th><th className="p-3">Target</th><th className="p-3">Details</th></tr></thead>
        <tbody>{rows.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-tp-muted">Nothing logged yet.</td></tr>}
          {rows.map((r) => <tr key={r.id} className="border-b border-tp-line align-top last:border-0"><td className="p-3 text-xs text-tp-muted">{r.createdAt.toLocaleString("en-NG")}</td><td className="p-3">{r.actor ? <>{r.actor.fullName}<div className="text-xs text-tp-muted">{r.actor.email}</div></> : <span className="text-tp-muted">System</span>}</td><td className="p-3 font-mono text-xs">{r.action}</td><td className="p-3 text-xs">{r.entityType}{r.entityId ? ` · ${r.entityId.slice(0, 10)}…` : ""}</td><td className="max-w-xs break-words p-3 font-mono text-[11px] text-tp-muted">{r.metadata ? JSON.stringify(r.metadata) : ""}</td></tr>)}</tbody></table></div>
      <div className="mt-4 flex items-center justify-between text-sm"><span className="text-tp-muted">{total} entr{total === 1 ? "y" : "ies"}</span><span className="flex gap-3">{page > 1 && <Link href={qs(page - 1)} className="text-tp-green">← Newer</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link href={qs(page + 1)} className="text-tp-green">Older →</Link>}</span></div>
    </>
  );
}
