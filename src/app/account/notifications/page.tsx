import Link from "next/link";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { markNotificationsReadAction } from "@/lib/account/actions";
import { formatDate } from "@/lib/site";

export const metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";
const PAGE = 20;

export default async function Notifications({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const u = (await getSessionUser())!;
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [total, unread, items] = await Promise.all([
    db.notification.count({ where: { userId: u.id } }), db.notification.count({ where: { userId: u.id, readAt: null } }),
    db.notification.findMany({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  return (
    <>
      <div className="mb-3 flex items-center justify-between"><p className="text-sm text-tp-muted">{unread} unread</p>{unread > 0 && <form action={markNotificationsReadAction}><button className="text-sm font-semibold text-tp-green">Mark all as read</button></form>}</div>
      <ul className="divide-y divide-tp-line rounded border border-tp-line bg-white">
        {items.length === 0 && <li className="p-6 text-center text-tp-muted">No notifications yet. New stories and announcements will appear here.</li>}
        {items.map((n) => (
          <li key={n.id} className={`flex items-start justify-between gap-3 p-4 ${n.readAt ? "" : "bg-green-50/60"}`}>
            <div className="min-w-0"><p className="text-xs uppercase text-tp-muted">{n.type.replace("_", " ").toLowerCase()} · {formatDate(n.createdAt)}</p>
              {n.href ? <Link href={`/account/notifications/open/${n.id}`} className="font-semibold hover:text-tp-green">{n.title}</Link> : <p className="font-semibold">{n.title}</p>}
              {n.body && <p className="text-sm text-tp-muted">{n.body}</p>}</div>
            {!n.readAt && <form action={markNotificationsReadAction}><input type="hidden" name="id" value={n.id} /><button className="shrink-0 text-xs text-tp-muted hover:text-tp-green">Mark read</button></form>}
          </li>))}
      </ul>
      {pages > 1 && <div className="mt-4 flex justify-center gap-4 text-sm font-semibold">{page > 1 && <Link href={`?page=${page - 1}`} className="text-tp-green">← Newer</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link href={`?page=${page + 1}`} className="text-tp-green">Older →</Link>}</div>}
    </>
  );
}
