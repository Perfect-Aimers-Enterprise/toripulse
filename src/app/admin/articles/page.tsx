import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { Flash } from "@/components/Flash";
import { requestChangesAction, unpublishArticleAction, deleteArticleAction } from "@/lib/content/article-actions";
import type { ArticleStatus } from "@prisma/client";

export const metadata = { title: "Articles" };
export const dynamic = "force-dynamic";

const PAGE = 20;
const STATUSES: ArticleStatus[] = ["DRAFT", "IN_REVIEW", "SCHEDULED", "PUBLISHED", "ARCHIVED"];
const btn = "rounded border border-tp-line px-2.5 py-1 text-xs font-medium hover:bg-gray-50";

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string; error?: string; ok?: string }> }) {
  const me = await requirePermission("article.view_all");
  const sp = await searchParams;
  const has = (k: string) => me.isOwner || me.permissions.has(k);
  const status = STATUSES.find((s) => s === sp.status);
  const page = Math.max(1, Number(sp.page) || 1);
  const where = status ? { status } : {};
  const [total, rows] = await Promise.all([
    db.article.count({ where }),
    db.article.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { category: { select: { name: true } }, author: { include: { user: { select: { fullName: true } } } } } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const qs = (p: number) => `?${new URLSearchParams({ ...(status ? { status } : {}), page: String(p) })}`;

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Articles</h1>
        {has("article.create") && <Link href="/admin/articles/new" className="rounded bg-tp-green px-4 py-2 text-sm font-semibold text-white">New article</Link>}
      </div>
      <Flash error={sp.error} ok={sp.ok} />
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href="/admin/articles" className={`rounded px-3 py-1 ${!status ? "bg-tp-ink text-white" : "bg-white border border-tp-line"}`}>All</Link>
        {STATUSES.map((s) => <Link key={s} href={`?status=${s}`} className={`rounded px-3 py-1 ${status === s ? "bg-tp-ink text-white" : "bg-white border border-tp-line"}`}>{s.replace("_", " ")}</Link>)}
      </div>
      <div className="overflow-x-auto rounded border border-tp-line bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-tp-line bg-gray-50 text-xs uppercase text-tp-muted"><tr><th className="p-3">Headline</th><th className="p-3">Category</th><th className="p-3">Byline</th><th className="p-3">Status</th><th className="p-3">Updated</th><th className="p-3">Actions</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-tp-muted">No articles yet.</td></tr>}
            {rows.map((a) => (
              <tr key={a.id} className="border-b border-tp-line align-top last:border-0">
                <td className="p-3 font-medium">{has("article.edit") ? <Link href={`/admin/articles/${a.id}`} className="hover:underline">{a.title}</Link> : a.title}</td>
                <td className="p-3">{a.category.name}</td>
                <td className="p-3">{a.author?.displayName ?? a.author?.user.fullName ?? "—"}</td>
                <td className="p-3">{a.status.replace("_", " ")}{a.scheduledFor && <div className="text-xs text-tp-muted">{a.scheduledFor.toLocaleString("en-NG")}</div>}</td>
                <td className="p-3 text-xs text-tp-muted">{a.updatedAt.toLocaleString("en-NG")}</td>
                <td className="p-3"><div className="flex flex-wrap gap-1">
                  <Link href={`/admin/articles/${a.id}/preview`} target="_blank" className={btn}>Preview</Link>
                  {a.status === "IN_REVIEW" && has("article.review") && <form action={requestChangesAction}><input type="hidden" name="id" value={a.id} /><button className={btn}>Request changes</button></form>}
                  {["PUBLISHED", "SCHEDULED"].includes(a.status) && has("article.publish") && <form action={unpublishArticleAction}><input type="hidden" name="id" value={a.id} /><button className={btn}>Unpublish</button></form>}
                  {has("article.delete") && <form action={deleteArticleAction}><input type="hidden" name="id" value={a.id} /><button className={`${btn} text-red-700`}>Delete</button></form>}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex items-center justify-between text-sm">
        <span className="text-tp-muted">{total} article{total === 1 ? "" : "s"}</span>
        <span className="flex gap-3">
          {page > 1 && <Link href={qs(page - 1)} className="text-tp-green">← Newer</Link>}
          <span>Page {page} of {pages}</span>
          {page < pages && <Link href={qs(page + 1)} className="text-tp-green">Older →</Link>}
        </span>
      </div>
    </>
  );
}
