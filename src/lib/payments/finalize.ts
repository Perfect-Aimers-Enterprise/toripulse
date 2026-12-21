import "server-only";
import { db } from "@/lib/db";
import { verifyTransaction } from "@/lib/payments/paystack";
import { computeAllocations } from "@/lib/payments/split";
import { findConflict } from "@/lib/ads/booking";
import { notifyAdvertisingTeam, row, table } from "@/lib/ads/notify";
import { sendEmail, emailLayout, button } from "@/lib/email";
import { appUrl } from "@/lib/newsletter/service";
import { fmtDay, naira } from "@/lib/ads/dates";
import { logAudit } from "@/lib/admin/audit";

export type FinalizeResult = { state: "success" | "already" | "failed" | "pending" | "unknown"; bookingToken?: string };

/**
 * The only place a payment becomes "paid". Idempotent: called by the browser callback AND the webhook,
 * in any order, any number of times. Never trusts the browser or the webhook body: it asks Paystack.
 */
export async function finalizePayment(reference: string): Promise<FinalizeResult> {
  const payment = await db.payment.findUnique({ where: { reference }, include: { booking: { include: { advertiser: true, slot: true, advertisement: true } } } });
  if (!payment) return { state: "unknown" };
  const token = payment.booking.accessToken;
  if (payment.status === "SUCCESS") return { state: "already", bookingToken: token };

  const v = await verifyTransaction(reference);

  if (v.status !== "success") {
    if (["failed", "abandoned", "reversed"].includes(v.status)) {
      await db.payment.updateMany({ where: { id: payment.id, status: "INITIALIZED" }, data: { status: v.status === "abandoned" ? "ABANDONED" : "FAILED", failureReason: v.status } });
      return { state: "failed", bookingToken: token };
    }
    return { state: "pending", bookingToken: token };
  }

  // Paystack says paid. Confirm it's the amount/currency/reference WE asked for.
  if (v.reference !== reference || v.amount !== payment.amountKobo || v.currency !== "NGN") {
    await db.payment.updateMany({ where: { id: payment.id, status: "INITIALIZED" }, data: { status: "FAILED", failureReason: `mismatch: paid ${v.amount} ${v.currency}, expected ${payment.amountKobo} NGN` } });
    await logAudit(null, "payment.mismatch", "Payment", payment.id, { paid: v.amount, expected: payment.amountKobo, currency: v.currency });
    await notifyAdvertisingTeam("Payment amount mismatch", `<p>Reference <strong>${reference}</strong> was paid for a different amount than expected. Review it in Paystack before taking any action.</p>`, "/admin/payments");
    return { state: "failed", bookingToken: token };
  }

  const subaccounts = await db.paystackSubaccount.findMany({ where: { isActive: true } });
  const claimed = await db.$transaction(async (tx) => {
    // Atomic claim: exactly one caller wins, so side effects below run exactly once.
    const res = await tx.payment.updateMany({ where: { id: payment.id, status: { not: "SUCCESS" } }, data: { status: "SUCCESS", verifiedAt: new Date(), paystackTransactionId: String(v.id), rawVerification: v as object as never, failureReason: null } });
    if (res.count !== 1) return false;
    if (payment.splitGroupCode) {
      const allocs = computeAllocations(payment.amountKobo, subaccounts.map((s) => ({ id: s.id, sharePercent: s.sharePercent, priority: s.priority })));
      await tx.paymentAllocation.createMany({ data: allocs.map((a) => ({ paymentId: payment.id, ...a })), skipDuplicates: true });
    }
    // A paid booking is never dropped. If its unpaid hold lapsed and someone else took the days, flag it for staff.
    const conflict = await findConflict(tx, payment.booking.slotId, payment.booking.startDate, payment.booking.endDate, payment.booking.id);
    await tx.advertisementBooking.updateMany({
      where: { id: payment.booking.id, status: { in: ["PENDING_PAYMENT", "EXPIRED"] } },
      data: { status: "AWAITING_APPROVAL", ...(conflict ? { adminNotes: "DATE CONFLICT: these days were taken by another booking while payment was pending. Reschedule with the advertiser or refund." } : {}) },
    });
    return true;
  });
  if (!claimed) return { state: "already", bookingToken: token };

  const b = payment.booking;
  await Promise.all([
    sendEmail(b.advertiser.email, "Payment received — ToriPulse advertising", emailLayout("Payment received",
      `<p>Thank you, ${b.advertiser.contactName.replace(/[<>&"]/g, "")}. We've received your payment and your advertisement is now awaiting review.</p>${table([row("Reference", reference), row("Placement", b.slot.name), row("Dates", `${fmtDay(b.startDate)} – ${fmtDay(new Date(b.endDate.getTime() - 86400000))}`), row("Amount paid", naira(payment.amountKobo))])}<p>We review every advertisement before it goes live. We'll email you as soon as it's approved, or if we need any changes.</p>${button(`${appUrl()}/advertise/manage/${token}`, "View your booking")}`)).catch((e) => console.error("[ads] receipt email failed", e)),
    notifyAdvertisingTeam("New advertising booking awaiting approval", `<p>A paid booking needs review.</p>${table([row("Advertiser", b.advertiser.companyName), row("Contact", `${b.advertiser.contactName} · ${b.advertiser.email}`), row("Placement", b.slot.name), row("Dates", `${fmtDay(b.startDate)} for ${b.durationDays} days`), row("Paid", naira(payment.amountKobo)), row("Reference", reference)])}`),
    logAudit(null, "payment.success", "Payment", payment.id, { reference, amountKobo: payment.amountKobo }),
  ]);
  return { state: "success", bookingToken: token };
}
