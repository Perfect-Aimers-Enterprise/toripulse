import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { Flash } from "@/components/Flash";
import { setCommentStatusAction, deleteCommentAction } from "@/lib/comments/actions";
import type { Prisma } from "@prisma/client";

export const metadata = { title: "Comments" };
export const dynamic = "force-dynamic";
const PAGE = 20;
const TABS: Record<string, { label: string; where: Prisma.CommentWhereInput }> = {
  pending: { label: "Pending", where: { status: "PENDING", reportCount: 0 } },
  reported: { label: "Reported", where: { OR: [{ reportCount: { gt: 0 } }, { reports: { some: { resolvedAt: null } } }], status: { in: ["APPROVED", "PENDING"] } } },
  approved: { label: "Approved", where: { status: "APPROVED" } },
  spam: { label: "Spam", where: { status: "SPAM" } },
  rejected: { label: "Rejected", where: { status: "REJECTED" } },
};
const btn = "rounded border border-tp-line px-2.5 py-1 text-xs font-medium hover:bg-gray-50";

export default async function CommentsAdmin({ searchParams }: { searchParams: Promise<{ tab?: string; page?: string; error?: string; ok?: string }> }) {
  await requirePermission("comment.moderate");
  const sp = await searchParams;
  const tab = sp.tab && sp.tab in TABS ? sp.tab : "pending";
  const page = Math.max(1, Number(sp.page) || 1);
  const where = TABS[tab].where;
  const [counts, total, rows] = await Promise.all([
    Promise.all(Object.entries(TABS).map(async ([k, t]) => [k, await db.comment.count({ where: t.where })] as const)),
    db.comment.count({ where }),
    db.comment.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { user: { select: { fullName: true, email: true } }, article: { select: { title: true, slug: true } }, parent: { select: { body: true } }, reports: { where: { resolvedAt: null }, select: { id: true, reason: true } } } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const Act = ({ id, status, label, danger }: { id: string; status: string; label: string; danger?: boolean }) => (<form action={setCommentStatusAction}><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={status} /><input type="hidden" name="tab" value={tab} /><button className={`${btn} ${danger ? "text-red-700" : ""}`}>{label}</button></form>);
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Comments</h1>
      <Flash error={sp.error} ok={sp.ok} />
      <div className="mb-4 flex flex-wrap gap-2 text-sm">{counts.map(([k, n]) => <Link key={k} href={`?tab=${k}`} className={`rounded px-3 py-1 ${tab === k ? "bg-tp-ink text-white" : "border border-tp-line bg-white"}`}>{TABS[k].label} ({n})</Link>)}</div>
      <div className="space-y-3">
        {rows.length === 0 && <p className="rounded border border-tp-line bg-white p-8 text-center text-tp-muted">Nothing here.</p>}
        {rows.map((c) => (
          <article key={c.id} className="rounded border border-tp-line bg-white p-4">
            <p className="text-xs text-tp-muted"><strong className="text-tp-ink">{c.user ? `${c.user.fullName} (${c.user.email})` : "Anonymous"}</strong> · {c.createdAt.toLocaleString("en-NG")} · on <Link href={`/news/${c.article.slug}`} target="_blank" className="text-tp-green underline">{c.article.title}</Link></p>
            {c.parent && <p className="mt-1 border-l-2 border-tp-line pl-2 text-xs text-tp-muted">Reply to: {c.parent.body.slice(0, 120)}{c.parent.body.length > 120 ? "…" : ""}</p>}
            <p className="mt-2 whitespace-pre-wrap break-words text-sm">{c.body}</p>
            {c.reports.length > 0 && <p className="mt-2 rounded bg-red-50 p-2 text-xs text-red-800">{c.reports.length} open report{c.reports.length === 1 ? "" : "s"}: {c.reports.map((r) => r.reason).join(" · ")}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {c.status !== "APPROVED" && <Act id={c.id} status="APPROVED" label="Approve" />}
              {c.status === "APPROVED" && c.reports.length > 0 && <Act id={c.id} status="APPROVED" label="Dismiss reports" />}
              {c.status !== "REJECTED" && <Act id={c.id} status="REJECTED" label="Reject" />}
              {c.status !== "SPAM" && <Act id={c.id} status="SPAM" label="Mark spam" danger />}
              <form action={deleteCommentAction}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="tab" value={tab} /><button className={`${btn} text-red-700`}>Delete</button></form>
            </div>
          </article>))}
      </div>
      {pages > 1 && <div className="mt-6 flex justify-center gap-4 text-sm font-semibold">{page > 1 && <Link href={`?tab=${tab}&page=${page - 1}`} className="text-tp-green">← Newer</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link href={`?tab=${tab}&page=${page + 1}`} className="text-tp-green">Older →</Link>}</div>}
    </>
  );
}
