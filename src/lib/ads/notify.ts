import "server-only";
import { db } from "@/lib/db";
import { sendEmail, emailLayout, button, escapeHtml } from "@/lib/email";
import { getCompany } from "@/lib/settings";
import { appUrl } from "@/lib/newsletter/service";

/** Notifies the company inbox plus every active staff member who can manage advertising. Never throws. */
export async function notifyAdvertisingTeam(subject: string, bodyHtml: string, path = "/admin/advertising") {
  try {
    const [company, staff] = await Promise.all([
      getCompany(),
      db.user.findMany({ where: { status: "ACTIVE", OR: [{ isOwner: true }, { role: { permissions: { some: { permission: { key: "ads.manage" } } } } }] }, select: { email: true } }),
    ]);
    const to = [...new Set([company.email, ...staff.map((s) => s.email)].filter(Boolean))];
    await Promise.all(to.map((t) => sendEmail(t, subject, emailLayout(subject, bodyHtml + button(`${appUrl()}${path}`, "Open in admin"))).catch(() => null)));
  } catch (e) { console.error("[ads] team notification failed", e); }
}

export const row = (k: string, v: string) => `<tr><td style="padding:4px 12px 4px 0;color:#5b6168">${escapeHtml(k)}</td><td style="padding:4px 0"><strong>${escapeHtml(v)}</strong></td></tr>`;
export const table = (rows: string[]) => `<table style="font-size:14px">${rows.join("")}</table>`;
