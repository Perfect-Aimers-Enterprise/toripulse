"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { logAudit } from "@/lib/admin/audit";
import { findApprovedConflict } from "@/lib/ads/booking";
import { addDays, fmtDay, lagosToday } from "@/lib/ads/dates";
import { sendEmail, emailLayout, button, escapeHtml } from "@/lib/email";
import { appUrl } from "@/lib/newsletter/service";
import { startRefund, reconcileRefunds } from "@/lib/payments/refund";

const back = (id: string, kind: "error" | "ok", msg: string): never => redirect(`/admin/advertising/${id}?${kind}=${encodeURIComponent(msg)}`);

async function load(id: string) {
  const b = await db.advertisementBooking.findUnique({ where: { id }, include: { advertiser: true, slot: true, advertisement: true, payments: true } });
  if (!b) redirect("/admin/advertising?error=Booking not found.");
  return b!;
}
const paid = (b: Awaited<ReturnType<typeof load>>) => b.payments.some((p) => p.status === "SUCCESS");
const mail = (b: Awaited<ReturnType<typeof load>>, subject: string, html: string) =>
  sendEmail(b.advertiser.email, subject, emailLayout(subject, html + button(`${appUrl()}/advertise/manage/${b.accessToken}`, "View your booking"))).catch((e) => console.error("[ads] email failed", e));
const refresh = (id: string) => { revalidatePath(`/admin/advertising/${id}`); revalidatePath("/admin/advertising"); revalidatePath("/", "layout"); };

export async function approveBookingAction(form: FormData) {
  const actor = await requirePermission("ads.manage");
  const b = await load(String(form.get("id")));
  if (b.status !== "AWAITING_APPROVAL") back(b.id, "error", "Only bookings awaiting approval can be approved.");
  if (!paid(b)) back(b.id, "error", "This booking has no verified payment.");
  if (await findApprovedConflict(b.slotId, b.startDate, b.endDate, b.id)) back(b.id, "error", "These dates overlap an approved campaign on this placement. Reschedule or reject with a refund.");
  await db.$transaction([
    db.advertisementBooking.update({ where: { id: b.id }, data: { status: "APPROVED", reviewedById: actor.id, reviewedAt: new Date() } }),
    db.advertisement.update({ where: { bookingId: b.id }, data: { isActive: true } }),
  ]);
  await logAudit(actor.id, "ads.approve", "AdvertisementBooking", b.id);
  await mail(b, "Your ToriPulse advertisement is approved", `<p>Good news — your advertisement for <strong>${escapeHtml(b.slot.name)}</strong> is approved and will run from <strong>${fmtDay(b.startDate)}</strong> to <strong>${fmtDay(addDays(b.endDate, -1))}</strong>.</p>`);
  refresh(b.id); back(b.id, "ok", "Approved. The advertiser has been emailed.");
}

export async function rejectBookingAction(form: FormData) {
  const actor = await requirePermission("ads.manage");
  const b = await load(String(form.get("id")));
  const reason = z.string().trim().min(5).max(500).safeParse(form.get("reason"));
  if (!reason.success) back(b.id, "error", "Give the advertiser a reason (at least 5 characters).");
  if (["REJECTED", "REFUNDED", "EXPIRED"].includes(b.status)) back(b.id, "error", "This booking is already closed.");
  await db.$transaction([
    db.advertisementBooking.update({ where: { id: b.id }, data: { status: "REJECTED", adminNotes: reason.data!, reviewedById: actor.id, reviewedAt: new Date() } }),
    db.advertisement.updateMany({ where: { bookingId: b.id }, data: { isActive: false } }),
  ]);
  await logAudit(actor.id, "ads.reject", "AdvertisementBooking", b.id, { reason: reason.data });
  await mail(b, "Your ToriPulse advertisement wasn't approved", `<p>We're sorry — we couldn't approve your advertisement.</p><p><strong>Reason:</strong> ${escapeHtml(reason.data!)}</p>${paid(b) ? "<p>Your payment will be refunded in full. Our finance team will be in touch.</p>" : ""}`);
  refresh(b.id); back(b.id, "ok", paid(b) ? "Rejected. Remember to refund the payment in Paystack, then mark it refunded here." : "Rejected.");
}

export async function requestCorrectionAction(form: FormData) {
  const actor = await requirePermission("ads.manage");
  const b = await load(String(form.get("id")));
  const msg = z.string().trim().min(5).max(500).safeParse(form.get("message"));
  if (!msg.success) back(b.id, "error", "Describe what needs to change (at least 5 characters).");
  if (!["AWAITING_APPROVAL", "CORRECTION_REQUESTED"].includes(b.status)) back(b.id, "error", "Corrections can only be requested before approval.");
  await db.advertisementBooking.update({ where: { id: b.id }, data: { status: "CORRECTION_REQUESTED", adminNotes: msg.data!, reviewedById: actor.id, reviewedAt: new Date() } });
  await logAudit(actor.id, "ads.request_correction", "AdvertisementBooking", b.id);
  await mail(b, "Changes needed for your ToriPulse advertisement", `<p>Before we can approve your advertisement we need a few changes:</p><p style="background:#fff8e1;padding:12px;border-radius:4px">${escapeHtml(msg.data!)}</p><p>Use the button below to update and resubmit it.</p>`);
  refresh(b.id); back(b.id, "ok", "Correction requested. The advertiser has been emailed.");
}

export async function setCampaignActiveAction(form: FormData) {
  const actor = await requirePermission("ads.manage");
  const b = await load(String(form.get("id")));
  const resume = form.get("resume") === "1";
  if (resume) {
    if (b.status !== "PAUSED") back(b.id, "error", "Only paused campaigns can be resumed.");
    if (b.endDate <= lagosToday()) back(b.id, "error", "This campaign's dates have passed. Extend it first.");
    if (b.payments.some((p) => p.refundStatus && p.refundStatus !== "failed")) back(b.id, "error", "This booking has a refund in progress and can't be resumed.");
    if (await findApprovedConflict(b.slotId, b.startDate, b.endDate, b.id)) back(b.id, "error", "Another approved campaign now overlaps these dates.");
    await db.$transaction([db.advertisementBooking.update({ where: { id: b.id }, data: { status: "APPROVED" } }), db.advertisement.updateMany({ where: { bookingId: b.id }, data: { isActive: true } })]);
  } else {
    if (!["APPROVED", "ACTIVE"].includes(b.status)) back(b.id, "error", "Only approved or live campaigns can be paused.");
    await db.$transaction([db.advertisementBooking.update({ where: { id: b.id }, data: { status: "PAUSED" } }), db.advertisement.updateMany({ where: { bookingId: b.id }, data: { isActive: false } })]);
  }
  await logAudit(actor.id, resume ? "ads.resume" : "ads.pause", "AdvertisementBooking", b.id);
  refresh(b.id); back(b.id, "ok", resume ? "Campaign resumed." : "Campaign paused.");
}

export async function extendCampaignAction(form: FormData) {
  const actor = await requirePermission("ads.manage");
  const b = await load(String(form.get("id")));
  const days = z.coerce.number().int().min(1).max(180).safeParse(form.get("days"));
  if (!days.success) back(b.id, "error", "Enter a number of days between 1 and 180.");
  if (!["APPROVED", "ACTIVE", "PAUSED", "EXPIRED"].includes(b.status)) back(b.id, "error", "Only approved campaigns can be extended.");
  const newEnd = addDays(b.endDate, days.data!);
  if (await findApprovedConflict(b.slotId, b.endDate, newEnd, b.id)) back(b.id, "error", "Another campaign is booked in those extra days.");
  const reopen = b.status === "EXPIRED";
  await db.$transaction([
    db.advertisementBooking.update({ where: { id: b.id }, data: { endDate: newEnd, durationDays: b.durationDays + days.data!, ...(reopen ? { status: "APPROVED" } : {}), adminNotes: `${b.adminNotes ? b.adminNotes + "\n" : ""}Extended by ${days.data} days on ${new Date().toISOString().slice(0, 10)}.` } }),
    ...(reopen ? [db.advertisement.updateMany({ where: { bookingId: b.id }, data: { isActive: true } })] : []),
  ]);
  await logAudit(actor.id, "ads.extend", "AdvertisementBooking", b.id, { days: days.data });
  refresh(b.id); back(b.id, "ok", `Extended by ${days.data} days.`);
}

const editSchema = z.object({
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().max(500).optional(),
  destinationUrl: z.url({ protocol: /^https$/, hostname: z.regexes.domain }).max(500),
  adminNotes: z.string().trim().max(1000).optional(),
});

export async function editAdvertisementAction(form: FormData) {
  const actor = await requirePermission("ads.manage");
  const b = await load(String(form.get("id")));
  const p = editSchema.safeParse(Object.fromEntries(form));
  if (!p.success) back(b.id, "error", "Check the details. The destination must be a valid https:// URL.");
  await db.$transaction([
    db.advertisement.update({ where: { bookingId: b.id }, data: { title: p.data!.title, description: p.data!.description || null, destinationUrl: p.data!.destinationUrl } }),
    db.advertisementBooking.update({ where: { id: b.id }, data: { adminNotes: p.data!.adminNotes || null } }),
  ]);
  await logAudit(actor.id, "ads.edit", "AdvertisementBooking", b.id);
  refresh(b.id); back(b.id, "ok", "Details saved.");
}

/** Records that staff have refunded the customer in the Paystack dashboard. It does not move money itself. */
export async function markRefundedAction(form: FormData) {
  const actor = await requirePermission("finance.view");
  if (!actor.isOwner && !actor.permissions.has("ads.manage")) back(String(form.get("id")), "error", "You don't have permission to do that.");
  const b = await load(String(form.get("id")));
  if (b.payments.some((p) => p.refundStatus && p.refundStatus !== "failed")) back(b.id, "error", "A Paystack refund is already in progress for this booking.");
  if (!["REJECTED", "EXPIRED", "CORRECTION_REQUESTED", "AWAITING_APPROVAL"].includes(b.status) || !paid(b)) back(b.id, "error", "Reject the booking first; only paid, closed bookings can be marked refunded.");
  await db.$transaction([
    db.payment.updateMany({ where: { bookingId: b.id, status: "SUCCESS" }, data: { status: "REFUNDED" } }),
    db.advertisementBooking.update({ where: { id: b.id }, data: { status: "REFUNDED" } }),
    db.advertisement.updateMany({ where: { bookingId: b.id }, data: { isActive: false } }),
  ]);
  await logAudit(actor.id, "ads.mark_refunded", "AdvertisementBooking", b.id);
  refresh(b.id); back(b.id, "ok", "Marked as refunded.");
}

/** Refunds the customer through Paystack. Needs payments.refund; Paystack finishes it asynchronously. */
export async function refundBookingAction(form: FormData) {
  const actor = await requirePermission("payments.refund");
  const id = String(form.get("id"));
  const reason = z.string().trim().min(5, "Give a reason (at least 5 characters).").max(300).safeParse(form.get("reason"));
  if (!reason.success) back(id, "error", reason.error.issues[0].message);
  const email = (await db.user.findUnique({ where: { id: actor.id }, select: { email: true } }))?.email ?? actor.email;
  const r = await startRefund(id, { id: actor.id, email }, reason.data!);
  refresh(id);
  back(id, r.ok ? "ok" : "error", r.ok ? `Refund started with Paystack (status: ${r.status}). The advertiser has been emailed and the ad has been taken down.` : r.error);
}

export async function checkRefundStatusAction(form: FormData) {
  await requirePermission("payments.refund");
  const id = String(form.get("id"));
  const r = await reconcileRefunds();
  refresh(id);
  back(id, "ok", r.changed ? "Refund status updated." : "No change yet. Refunds can take a few days to complete.");
}
