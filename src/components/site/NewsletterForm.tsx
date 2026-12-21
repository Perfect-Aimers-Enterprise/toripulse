"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";
import { subscribeAction } from "@/lib/newsletter/actions";

export const NL_SUBSCRIBED_KEY = "tp:nl:subscribed";

export function NewsletterForm({ source, dark = false, autoFocus = false }: { source: "homepage" | "footer" | "popup" | "article"; dark?: boolean; autoFocus?: boolean }) {
  const [state, action, pending] = useActionState(subscribeAction, undefined);
  useEffect(() => { if (state?.message) try { localStorage.setItem(NL_SUBSCRIBED_KEY, "1"); } catch { /* ignore */ } }, [state?.message]);

  if (state?.message) return <p role="status" className={`rounded p-3 text-sm font-medium ${dark ? "bg-white/10 text-white" : "bg-green-50 text-tp-green-dark"}`}>{state.message}</p>;
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="source" value={source} />
      <div aria-hidden className="absolute -left-[9999px]"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor={`nl-${source}`}>Email address</label>
        <input id={`nl-${source}`} name="email" type="email" required autoComplete="email" autoFocus={autoFocus} placeholder="Your email address"
          className="w-full rounded border border-tp-line bg-white px-3 py-2.5 text-base text-tp-ink outline-none focus:border-tp-green focus:ring-2 focus:ring-tp-green/30" />
        <button disabled={pending} className="shrink-0 rounded bg-tp-green px-5 py-2.5 font-semibold text-white hover:bg-tp-green-dark disabled:opacity-60 sm:bg-tp-green">{pending ? "Subscribing…" : "Subscribe"}</button>
      </div>
      {state?.error && <p role="alert" className={`text-sm ${dark ? "text-red-300" : "text-red-700"}`}>{state.error}</p>}
      <p className={`text-xs ${dark ? "text-gray-400" : "text-tp-muted"}`}>By subscribing you agree to receive ToriPulse emails. Unsubscribe any time. <Link href="/privacy" className="underline">Privacy Policy</Link>.</p>
    </form>
  );
}
