import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { logAudit } from "@/lib/admin/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Neutralise spreadsheet formula injection (=, +, -, @) and quote every cell. */
const cell = (v: unknown) => {
  let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET() {
  const u = await getSessionUser();
  if (!u || !(u.isOwner || u.permissions.has("newsletter.manage"))) return new Response("Forbidden", { status: 403 });
  const rows = await db.newsletterSubscriber.findMany({ orderBy: { createdAt: "asc" } });
  const header = ["email", "status", "topics", "source", "consent_at", "verified_at", "unsubscribed_at", "created_at"];
  const csv = [header.join(","), ...rows.map((r) => [r.email, r.status, r.segments.join("|"), r.source, r.consentAt, r.verifiedAt, r.unsubscribedAt, r.createdAt].map(cell).join(","))].join("\n");
  await logAudit(u.id, "newsletter.export", "NewsletterSubscriber", undefined, { rows: rows.length });
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="toripulse-subscribers-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}
