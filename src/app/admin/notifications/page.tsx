import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { Flash } from "@/components/Flash";
import { sendAnnouncementAction } from "@/lib/notifications/admin-actions";

export const metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";
const input = "w-full rounded border border-tp-line px-3 py-2 text-sm";

export default async function NotificationsAdmin({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const me = await requirePermission("notification.send");
  const sp = await searchParams;
  const [readers, history] = await Promise.all([
    db.user.count({ where: { status: "ACTIVE" } }),
    me.isOwner || me.permissions.has("audit.view") ? db.auditLog.findMany({ where: { action: "notification.announce" }, orderBy: { createdAt: "desc" }, take: 10, include: { actor: { select: { fullName: true } } } }) : [],
  ]);
  return (
    <>
      <h1 className="mb-2 text-2xl font-bold">Notifications</h1>
      <p className="mb-6 max-w-2xl text-sm text-tp-muted">New-story notifications are sent automatically the first time a story goes live. Use this page for important editorial announcements to your {readers} active readers (those who haven't opted out of announcements).</p>
      <Flash error={sp.error} ok={sp.ok} />
      <form action={sendAnnouncementAction} className="max-w-xl space-y-3 rounded border border-tp-line bg-white p-5">
        <label className="block text-sm font-medium">Title<input name="title" required minLength={3} maxLength={120} className={input} /></label>
        <label className="block text-sm font-medium">Message (optional)<textarea name="body" maxLength={300} rows={3} className={input} /></label>
        <label className="block text-sm font-medium">Link (optional, e.g. /news/our-story or https://…)<input name="href" maxLength={300} className={input} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="alsoEmail" /> Also email newsletter subscribers</label>
        <button className="rounded bg-tp-green px-5 py-2.5 text-sm font-semibold text-white">Send announcement</button>
        <p className="text-xs text-tp-muted">This can't be unsent. Check the wording first.</p>
      </form>
      {history.length > 0 && <section className="mt-8"><h2 className="mb-2 font-semibold">Recent announcements</h2><ul className="divide-y divide-tp-line rounded border border-tp-line bg-white text-sm">{history.map((h) => { const m = (h.metadata ?? {}) as { title?: string; readers?: number; emailed?: boolean }; return <li key={h.id} className="p-3"><span className="font-medium">{m.title}</span><div className="text-xs text-tp-muted">{h.actor?.fullName ?? "System"} · {h.createdAt.toLocaleString("en-NG")} · {m.readers ?? 0} readers{m.emailed ? " + email" : ""}</div></li>; })}</ul></section>}
    </>
  );
}
