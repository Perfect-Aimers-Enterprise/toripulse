import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { markMessageHandledAction } from "@/lib/admin/company-actions";

export const metadata = { title: "Messages" };
export const dynamic = "force-dynamic";

export default async function MessagesPage() {
  await requirePermission("company.manage");
  const msgs = await db.contactMessage.findMany({ orderBy: [{ handledAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }], take: 100 });
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">Contact messages</h1>
      {msgs.length === 0 && <p className="text-tp-muted">No messages yet.</p>}
      <div className="space-y-3">
        {msgs.map((m) => (
          <article key={m.id} className={`rounded border border-tp-line bg-white p-4 ${m.handledAt ? "opacity-60" : ""}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{m.subject} <span className="ml-2 rounded bg-gray-100 px-2 py-0.5 text-xs font-medium">{m.topic}</span></p>
              <form action={markMessageHandledAction}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="handled" value={m.handledAt ? "0" : "1"} /><button className="rounded border border-tp-line px-2.5 py-1 text-xs font-medium hover:bg-gray-50">{m.handledAt ? "Reopen" : "Mark handled"}</button></form>
            </div>
            <p className="text-xs text-tp-muted">{m.name} · <a className="text-tp-green" href={`mailto:${m.email}`}>{m.email}</a> · {m.createdAt.toLocaleString("en-NG")}</p>
            <p className="mt-2 whitespace-pre-wrap text-sm">{m.message}</p>
          </article>
        ))}
      </div>
    </>
  );
}
