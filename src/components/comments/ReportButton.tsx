"use client";
import { useActionState } from "react";
import { reportCommentAction } from "@/lib/comments/actions";

export function ReportButton({ commentId }: { commentId: string }) {
  const [state, action, pending] = useActionState(reportCommentAction, undefined);
  return (
    <details className="relative inline-block">
      <summary className="cursor-pointer list-none text-xs text-tp-muted hover:text-red-700">Report</summary>
      <form action={action} className="absolute left-0 top-5 z-10 w-60 space-y-2 rounded border border-tp-line bg-white p-3 shadow-lg">
        <input type="hidden" name="commentId" value={commentId} />
        {state?.message ? <p role="status" className="text-sm text-tp-green-dark">{state.message}</p> : (<>
          <label className="block text-xs font-medium">Why are you reporting this?
            <select name="reason" required className="mt-1 w-full rounded border border-tp-line px-2 py-1.5 text-sm"><option value="">Choose…</option><option value="SPAM">Spam</option><option value="ABUSE">Abusive or hateful</option><option value="MISINFORMATION">Misleading</option><option value="OTHER">Other</option></select></label>
          {state?.error && <p role="alert" className="text-xs text-red-700">{state.error}</p>}
          <button disabled={pending} className="rounded bg-tp-ink px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">{pending ? "Sending…" : "Send report"}</button></>)}
      </form>
    </details>
  );
}
