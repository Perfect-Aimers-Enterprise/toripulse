"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RichTextEditor, type EditorSnapshot } from "@/components/editor/RichTextEditor";
import { saveCampaignAction } from "@/lib/newsletter/admin-actions";

type Props = {
  campaign?: { id: string; subject: string; segment: string | null; contentHtml: string; scheduledFor: string | null; status: string };
  topics: { slug: string; name: string }[];
  counts: { all: number; bySlug: Record<string, number> };
};
const field = "w-full rounded border border-tp-line px-3 py-2 text-sm outline-none focus:border-tp-green";

export function CampaignForm({ campaign, topics, counts }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [segment, setSegment] = useState(campaign?.segment ?? "");
  const snap = useRef<EditorSnapshot>({ html: campaign?.contentHtml ?? "", json: undefined });
  const idRef = useRef(campaign?.id);
  const formRef = useRef<HTMLFormElement>(null);
  const recipients = segment ? counts.bySlug[segment] ?? 0 : counts.all;

  function run(intent: "save" | "test" | "send" | "schedule") {
    if (intent === "send" && !window.confirm(`Send this newsletter now to ${recipients} subscriber${recipients === 1 ? "" : "s"}? This can't be undone.`)) return;
    const f = new FormData(formRef.current!);
    setMsg(null);
    start(async () => {
      const res = await saveCampaignAction({
        id: idRef.current, intent, subject: String(f.get("subject") ?? ""), segment: segment || null,
        contentHtml: snap.current.html, contentJson: snap.current.json,
        scheduledFor: f.get("scheduledFor") ? new Date(String(f.get("scheduledFor"))).toISOString() : undefined,
      });
      if (!res.ok) return setMsg({ kind: "error", text: res.error });
      idRef.current = res.id;
      setMsg({ kind: "ok", text: res.message });
      if (intent === "send") router.push("/admin/newsletter?ok=" + encodeURIComponent(res.message));
      else if (!campaign) router.replace(`/admin/newsletter/campaigns/${res.id}`);
    });
  }

  return (
    <form ref={formRef} onSubmit={(e) => e.preventDefault()} className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="min-w-0 space-y-4">
        <label className="block text-sm font-semibold">Subject<input name="subject" defaultValue={campaign?.subject} required maxLength={150} className={`${field} mt-1 text-base`} /></label>
        <div><span className="mb-1 block text-sm font-semibold">Content</span><RichTextEditor initialHtml={campaign?.contentHtml} onChange={(s) => (snap.current = s)} /></div>
      </div>
      <aside className="space-y-3 rounded border border-tp-line bg-white p-4">
        <label className="block text-sm font-semibold">Audience
          <select value={segment} onChange={(e) => setSegment(e.target.value)} className={`${field} mt-1`}>
            <option value="">All active subscribers</option>
            {topics.map((t) => <option key={t.slug} value={t.slug}>{t.name} subscribers</option>)}
          </select></label>
        <p className="text-sm text-tp-muted">{recipients} active recipient{recipients === 1 ? "" : "s"}. Subscribers who chose no topics receive every newsletter.</p>
        {msg && <p role={msg.kind === "error" ? "alert" : "status"} className={`rounded px-2 py-1.5 text-sm ${msg.kind === "error" ? "bg-red-50 text-red-800" : "bg-green-50 text-tp-green-dark"}`}>{msg.text}</p>}
        <button type="button" disabled={pending} onClick={() => run("save")} className="w-full rounded border border-tp-green px-3 py-2 text-sm font-semibold text-tp-green disabled:opacity-60">Save draft</button>
        <button type="button" disabled={pending} onClick={() => run("test")} className="w-full rounded border border-tp-line px-3 py-2 text-sm font-semibold disabled:opacity-60">Send test to me</button>
        <button type="button" disabled={pending || recipients === 0} onClick={() => run("send")} className="w-full rounded bg-tp-green px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">Send now</button>
        <div className="border-t border-tp-line pt-3">
          <label className="block text-sm font-semibold">Schedule for<input name="scheduledFor" type="datetime-local" defaultValue={campaign?.scheduledFor ? new Date(new Date(campaign.scheduledFor).getTime() - new Date(campaign.scheduledFor).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ""} className={`${field} mt-1`} /></label>
          <p className="mt-1 text-xs text-tp-muted">Scheduled newsletters are sent by the daily job, so they go out at the next daily run after this time.</p>
          <button type="button" disabled={pending} onClick={() => run("schedule")} className="mt-2 w-full rounded border border-tp-line px-3 py-2 text-sm font-semibold disabled:opacity-60">Schedule</button>
        </div>
      </aside>
    </form>
  );
}
