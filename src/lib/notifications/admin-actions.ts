"use server";

import { z } from "zod";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { logAudit } from "@/lib/admin/audit";
import { button, escapeHtml } from "@/lib/email";
import { appUrl, processCampaigns } from "@/lib/newsletter/service";

const schema = z.object({
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().max(300).optional(),
  href: z.string().trim().max(300).optional(),
});
const back = (kind: "error" | "ok", msg: string): never => redirect(`/admin/notifications?${kind}=${encodeURIComponent(msg)}`);

/** In-site announcement to every reader who hasn't opted out; optionally also emailed to newsletter subscribers. */
export async function sendAnnouncementAction(form: FormData) {
  const actor = await requirePermission("notification.send");
  const p = schema.safeParse(Object.fromEntries(form));
  if (!p.success) back("error", "Enter a title (3–120 characters).");
  const href = p.data!.href || null;
  if (href && !(href.startsWith("/") && !href.startsWith("//")) && !/^https:\/\//.test(href)) back("error", "Link must start with / or https://");

  let sent = 0, cursor: string | undefined;
  for (;;) {
    const users = await db.user.findMany({
      where: { status: "ACTIVE", OR: [{ notificationPref: { is: null } }, { notificationPref: { is: { announcements: true } } }] },
      select: { id: true }, orderBy: { id: "asc" }, take: 1000, ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    });
    if (users.length === 0) break;
    await db.notification.createMany({ data: users.map((u) => ({ userId: u.id, type: "ANNOUNCEMENT" as const, title: p.data!.title, body: p.data!.body || null, href })) });
    sent += users.length; cursor = users[users.length - 1].id;
    if (users.length < 1000) break;
  }

  let emailed = false;
  if (form.get("alsoEmail") === "on") {
    const link = href ? (href.startsWith("/") ? `${appUrl()}${href}` : href) : null;
    await db.newsletterCampaign.create({ data: { subject: p.data!.title, status: "SENDING", contentHtml: `${p.data!.body ? `<p style="font-size:17px">${escapeHtml(p.data!.body)}</p>` : ""}${link ? button(link, "Read more") : ""}`, createdById: actor.id } });
    after(() => processCampaigns(50_000));
    emailed = true;
  }
  await logAudit(actor.id, "notification.announce", "Notification", undefined, { title: p.data!.title, readers: sent, emailed });
  back("ok", `Announcement sent to ${sent} reader${sent === 1 ? "" : "s"}${emailed ? " and queued for newsletter subscribers" : ""}.`);
}
