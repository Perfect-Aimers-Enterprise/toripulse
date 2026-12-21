import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { Flash } from "@/components/Flash";
import { setReaderStatusAction } from "@/lib/admin/user-actions";
import type { UserStatus } from "@prisma/client";

export const metadata = { title: "Users" };
export const dynamic = "force-dynamic";
const PAGE = 25;
const STATUSES: UserStatus[] = ["ACTIVE", "PENDING_VERIFICATION", "SUSPENDED"];

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string; error?: string; ok?: string }> }) {
  const me = await requirePermission("user.view");
  const sp = await searchParams;
  const canManage = me.isOwner || me.permissions.has("user.manage");
  const status = STATUSES.find((s) => s === sp.status);
  const q = (sp.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Number(sp.page) || 1);
  const where = { roleId: null, ...(status ? { status } : {}), ...(q ? { OR: [{ email: { contains: q, mode: "insensitive" as const } }, { fullName: { contains: q, mode: "insensitive" as const } }] } : {}) };
  const [total, rows] = await Promise.all([db.user.count({ where }), db.user.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { _count: { select: { comments: true, likes: true } } } })]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const qs = (p: number) => `?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), page: String(p) })}`;
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Registered readers</h1>
      <Flash error={sp.error} ok={sp.ok} />
      <form className="mb-4 flex flex-wrap gap-2"><input name="q" defaultValue={q} placeholder="Search name or email" className="rounded border border-tp-line px-3 py-1.5 text-sm" /><select name="status" defaultValue={status ?? ""} className="rounded border border-tp-line px-2 py-1.5 text-sm"><option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ").toLowerCase()}</option>)}</select><button className="rounded border border-tp-line px-3 py-1.5 text-sm">Filter</button></form>
      <div className="overflow-x-auto rounded border border-tp-line bg-white"><table className="w-full min-w-[680px] text-left text-sm">
        <thead className="border-b border-tp-line bg-gray-50 text-xs uppercase text-tp-muted"><tr><th className="p-3">Name</th><th className="p-3">Status</th><th className="p-3">Comments</th><th className="p-3">Likes</th><th className="p-3">Joined</th>{canManage && <th className="p-3"></th>}</tr></thead>
        <tbody>{rows.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-tp-muted">No readers match.</td></tr>}
          {rows.map((u) => <tr key={u.id} className="border-b border-tp-line last:border-0"><td className="p-3 font-medium">{u.fullName}<div className="text-xs font-normal text-tp-muted">{u.email}</div></td><td className="p-3">{u.status.replace(/_/g, " ").toLowerCase()}</td><td className="p-3">{u._count.comments}</td><td className="p-3">{u._count.likes}</td><td className="p-3 text-xs text-tp-muted">{u.createdAt.toLocaleDateString("en-NG")}</td>
            {canManage && <td className="p-3">{u.isOwner ? null : <form action={setReaderStatusAction}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="suspend" value={u.status === "SUSPENDED" ? "0" : "1"} /><button className="rounded border border-tp-line px-2.5 py-1 text-xs font-medium hover:bg-gray-50">{u.status === "SUSPENDED" ? "Reinstate" : "Suspend"}</button></form>}</td>}</tr>)}</tbody></table></div>
      <div className="mt-4 flex items-center justify-between text-sm"><span className="text-tp-muted">{total} reader{total === 1 ? "" : "s"}</span><span className="flex gap-3">{page > 1 && <Link href={qs(page - 1)} className="text-tp-green">← Newer</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link href={qs(page + 1)} className="text-tp-green">Older →</Link>}</span></div>
    </>
  );
}
