"use client";
import { useActionState } from "react";
import { contactAction } from "@/lib/contact-actions";

const f = "mt-1 w-full rounded border border-tp-line px-3 py-2.5 text-base outline-none focus:border-tp-green focus:ring-2 focus:ring-tp-green/20";

export function ContactForm({ defaultTopic = "GENERAL" }: { defaultTopic?: string }) {
  const [state, action, pending] = useActionState(contactAction, undefined);
  if (state?.message) return <p role="status" className="rounded border border-green-200 bg-green-50 p-4 text-tp-green-dark">{state.message}</p>;
  return (
    <form action={action} className="space-y-4">
      <label className="block text-sm font-medium">Topic
        <select name="topic" defaultValue={defaultTopic} className={f}>
          <option value="GENERAL">General</option><option value="EDITORIAL">Editorial enquiry</option><option value="ADVERTISING">Advertising enquiry</option><option value="BUSINESS">Business enquiry</option>
        </select></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">Your name<input name="name" required maxLength={80} autoComplete="name" className={f} /></label>
        <label className="block text-sm font-medium">Email<input name="email" type="email" required autoComplete="email" className={f} /></label>
      </div>
      <label className="block text-sm font-medium">Subject<input name="subject" required maxLength={120} className={f} /></label>
      <label className="block text-sm font-medium">Message<textarea name="message" required minLength={10} maxLength={4000} rows={6} className={f} /></label>
      <div aria-hidden className="absolute -left-[9999px]"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <button disabled={pending} className="rounded bg-tp-green px-6 py-2.5 font-semibold text-white hover:bg-tp-green-dark disabled:opacity-60">{pending ? "Sending…" : "Send message"}</button>
    </form>
  );
}
