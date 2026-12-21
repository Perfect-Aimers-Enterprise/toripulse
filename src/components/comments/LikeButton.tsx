"use client";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { toggleLikeAction } from "@/lib/likes/actions";

type Status = { ready: boolean; signedIn: boolean; liked: boolean };

/** The count comes from the cached page; whether *you* liked it is fetched after load (the page itself is shared by everyone). */
export function LikeButton({ articleId, initialCount }: { articleId: string; initialCount: number }) {
  const [st, setSt] = useState<Status>({ ready: false, signedIn: false, liked: false });
  const [count, setCount] = useState(initialCount);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    let off = false;
    fetch(`/api/me?article=${encodeURIComponent(articleId)}`, { cache: "no-store" }).then((r) => r.json())
      .then((j) => !off && setSt({ ready: true, signedIn: !!j.signedIn, liked: !!j.liked })).catch(() => !off && setSt({ ready: true, signedIn: false, liked: false }));
    return () => { off = true; };
  }, [articleId]);

  if (st.ready && !st.signedIn) return <Link href="/login" className="inline-flex items-center gap-1.5 rounded border border-tp-line px-3 py-1 text-sm font-semibold hover:border-tp-green hover:text-tp-green"><Heart size={16} /> {count} <span className="font-normal text-tp-muted">· Sign in to like</span></Link>;
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" disabled={pending || !st.ready} aria-pressed={st.liked} onClick={() => {
        setMsg(null); const prev = { liked: st.liked, count };
        setSt({ ...st, liked: !st.liked }); setCount(count + (st.liked ? -1 : 1)); // optimistic
        start(async () => { const r = await toggleLikeAction(articleId); if (r.ok) { setSt((s) => ({ ...s, liked: r.liked })); setCount(r.count); } else { setSt((s) => ({ ...s, liked: prev.liked })); setCount(prev.count); setMsg(r.error); } });
      }} className={`inline-flex items-center gap-1.5 rounded border px-3 py-1 text-sm font-semibold ${st.liked ? "border-tp-green bg-green-50 text-tp-green-dark" : "border-tp-line hover:border-tp-green"}`}>
        <Heart size={16} fill={st.liked ? "currentColor" : "none"} /> {count}<span className="sr-only">{st.liked ? "Unlike" : "Like"} this story</span>
      </button>
      {msg && <span role="alert" className="text-xs text-red-700">{msg}</span>}
    </span>
  );
}
