"use client";
import { useActionState, useRef, useEffect } from "react";
import Link from "next/link";
import { submitCommentAction } from "@/lib/comments/actions";
import { useMe } from "@/components/site/MeProvider";

export function CommentForm({ articleId, parentId, compact = false }: { articleId: string; parentId?: string; compact?: boolean }) {
  const me = useMe();
  const [state, action, pending] = useActionState(submitCommentAction, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.message) ref.current?.reset(); }, [state?.message]);
  return (
    <form ref={ref} action={action} className="space-y-2">
      <input type="hidden" name="articleId" value={articleId} />
      {parentId && <input type="hidden" name="parentId" value={parentId} />}
      <div aria-hidden className="absolute -left-[9999px]"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label className="sr-only" htmlFor={`c-${parentId ?? "new"}`}>{parentId ? "Your reply" : "Your comment"}</label>
      <textarea id={`c-${parentId ?? "new"}`} name="body" required minLength={2} maxLength={2000} rows={compact ? 2 : 4} placeholder={parentId ? "Write a reply…" : "Join the conversation…"}
        className="w-full rounded border border-tp-line px-3 py-2 text-base outline-none focus:border-tp-green focus:ring-2 focus:ring-tp-green/20" />
      {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      {state?.message && <p role="status" className="text-sm text-tp-green-dark">{state.message}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="rounded bg-tp-green px-4 py-2 text-sm font-semibold text-white hover:bg-tp-green-dark disabled:opacity-60">{pending ? "Posting…" : parentId ? "Reply" : "Post comment"}</button>
        {me.ready && !me.signedIn && <span className="text-xs text-tp-muted">Posting as <strong>Anonymous</strong>. <Link href="/login" className="text-tp-green underline">Sign in</Link> to comment with your name.</span>}
      </div>
    </form>
  );
}
