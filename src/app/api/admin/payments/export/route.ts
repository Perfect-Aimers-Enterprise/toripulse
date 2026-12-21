import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { logAudit } from "@/lib/admin/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const cell = (v: unknown) => { let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };

export async function GET() {
  const u = await getSessionUser();
  if (!u || !(u.isOwner || u.permissions.has("finance.reports"))) return new Response("Forbidden", { status: 403 });
  const rows = await db.payment.findMany({ orderBy: { createdAt: "asc" }, include: { booking: { include: { advertiser: true, slot: true } }, allocations: { include: { subaccount: true } } } });
  const header = ["reference", "status", "amount_ngn", "slot", "advertiser", "campaign_start", "campaign_days", "verified_at", "split_code", "allocations"];
  const csv = [header.join(","), ...rows.map((p) => [p.reference, p.status, (p.amountKobo / 100).toFixed(2), p.booking.slot.code, p.booking.advertiser.companyName, p.booking.startDate.toISOString().slice(0, 10), p.booking.durationDays, p.verifiedAt, p.splitGroupCode, p.allocations.map((a) => `${a.subaccount.label}:${(a.amountKobo / 100).toFixed(2)}`).join("|")].map(cell).join(","))].join("\n");
  await logAudit(u.id, "finance.export_payments", "Payment", undefined, { rows: rows.length });
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="toripulse-payments-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}
