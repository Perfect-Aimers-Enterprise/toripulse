import { db } from "@/lib/db";
import { CommentForm } from "./CommentForm";
import { ReportButton } from "./ReportButton";
import { formatDate } from "@/lib/site";

type Item = { id: string; body: string; createdAt: Date; user: { fullName: string } | null };

function Comment({ c, articleId, canReply }: { c: Item; articleId: string; canReply: boolean }) {
  return (
    <div id={`comment-${c.id}`} className="scroll-mt-24">
      <p className="text-sm"><strong>{c.user?.fullName ?? "Anonymous"}</strong> <span className="text-xs text-tp-muted">· {formatDate(c.createdAt)}</span></p>
      {/* Plain text only: React escapes it, so commenters can never inject HTML or scripts. */}
      <p className="mt-1 whitespace-pre-wrap break-words">{c.body}</p>
      <div className="mt-1 flex items-center gap-4">
        {canReply && <details className="group"><summary className="cursor-pointer list-none text-xs font-semibold text-tp-green">Reply</summary><div className="mt-2"><CommentForm articleId={articleId} parentId={c.id} compact /></div></details>}
        <ReportButton commentId={c.id} />
      </div>
    </div>
  );
}

export async function CommentSection({ articleId }: { articleId: string }) {
  const [top, total] = await Promise.all([
    db.comment.findMany({
      where: { articleId, status: "APPROVED", parentId: null }, orderBy: { createdAt: "desc" }, take: 100,
      select: { id: true, body: true, createdAt: true, user: { select: { fullName: true } }, replies: { where: { status: "APPROVED" }, orderBy: { createdAt: "asc" }, take: 50, select: { id: true, body: true, createdAt: true, user: { select: { fullName: true } } } } },
    }),
    db.comment.count({ where: { articleId, status: "APPROVED" } }),
  ]);
  return (
    <section id="comments" className="mt-10" aria-labelledby="comments-title">
      <h2 id="comments-title" className="mb-4 border-b-2 border-tp-green pb-1 text-lg font-extrabold uppercase tracking-wide">Comments ({total})</h2>
      <div className="mb-8"><CommentForm articleId={articleId} /></div>
      {top.length === 0 ? <p className="text-tp-muted">No comments yet. Be the first to share your thoughts.</p> : (
        <ul className="space-y-6">{top.map((c) => (
          <li key={c.id}>
            <Comment c={c} articleId={articleId} canReply />
            {c.replies.length > 0 && <ul className="mt-3 space-y-4 border-l-2 border-tp-line pl-4">{c.replies.map((r) => <li key={r.id}><Comment c={r} articleId={articleId} canReply={false} /></li>)}</ul>}
          </li>
        ))}</ul>
      )}
    </section>
  );
}
