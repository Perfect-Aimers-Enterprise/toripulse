import "server-only";
import { db } from "@/lib/db";
import { createRefund, fetchRefundsByReference, PaystackError } from "@/lib/payments/paystack";
import { refundOutcome, refundReferenceFor } from "@/lib/payments/refund-status";
import { notifyAdvertisingTeam, row, table } from "@/lib/ads/notify";
import { sendEmail, emailLayout, button } from "@/lib/email";
import { appUrl } from "@/lib/newsletter/service";
import { naira } from "@/lib/ads/dates";
import { logAudit } from "@/lib/admin/audit";

type Started = { ok: true; status: string } | { ok: false; error: string };

/** Starts a full Paystack refund for a paid booking. Safe to call twice: the refund reference is deterministic. */
export async function startRefund(bookingId: string, actor: { id: string; email: string }, reason: string): Promise<Started> {
  const booking = await db.advertisementBooking.findUnique({ where: { id: bookingId }, include: { advertiser: true, slot: true, payments: { where: { status: "SUCCESS" }, orderBy: { createdAt: "desc" }, take: 1 } } });
  const payment = booking?.payments[0];
  if (!booking || !payment) return { ok: false, error: "There is no completed payment to refund on this booking." };
  if (payment.refundStatus && refundOutcome(payment.refundStatus) !== "failed") return { ok: false, error: `A refund is already ${payment.refundStatus}.` };

  const refundRef = refundReferenceFor(payment.reference);
  let status = "pending", expected: string | null | undefined;
  try {
    const r = await createRefund({ transaction: payment.reference, reference: refundRef, customerNote: `Refund for ToriPulse advertising booking ${booking.reference}`, merchantNote: `${reason.slice(0, 150)} (by ${actor.email})` });
    status = r.status; expected = r.expected_at;
  } catch (e) {
    if (e instanceof PaystackError && e.status === 409) status = "pending"; // already created earlier: pick up its real status below
    else return { ok: false, error: e instanceof Error ? e.message : "Paystack couldn't start the refund." };
  }

  await db.$transaction([
    db.payment.update({ where: { id: payment.id }, data: { refundReference: refundRef, refundStatus: status, refundNote: reason.slice(0, 300) } }),
    db.advertisement.updateMany({ where: { bookingId }, data: { isActive: false } }), // stop serving the ad immediately
    ...(["AWAITING_APPROVAL", "CORRECTION_REQUESTED"].includes(booking.status) ? [db.advertisementBooking.update({ where: { id: bookingId }, data: { status: "REJECTED", adminNotes: `Refunded: ${reason.slice(0, 300)}` } })] : []),
  ]);
  await logAudit(actor.id, "payments.refund_start", "Payment", payment.id, { booking: booking.reference, amountKobo: payment.amountKobo });
  await sendEmail(booking.advertiser.email, "Your ToriPulse refund is on its way", emailLayout("Refund started",
    `<p>We've started a full refund of <strong>${naira(payment.amountKobo)}</strong> for your advertising booking <strong>${booking.reference}</strong>.</p><p>Refunds go back to the original payment method and usually take a few business days${expected ? ` (expected by ${new Date(expected).toDateString()})` : ""}, depending on your bank.</p>${button(`${appUrl()}/advertise/manage/${booking.accessToken}`, "View your booking")}`)).catch(() => null);
  if (refundOutcome(status) !== "in-progress") await reconcileRefunds();
  return { ok: true, status };
}

/**
 * Asks Paystack for the true state of every unfinished refund and applies it. Idempotent. Used by the
 * refund webhooks (whose payload we deliberately don't rely on), the admin "check status" button and the daily job.
 */
export async function reconcileRefunds() {
  const open = await db.payment.findMany({ where: { refundReference: { not: null }, refundStatus: { in: ["pending", "processing", "needs-attention"] } }, include: { booking: { include: { advertiser: true, slot: true } } }, take: 50 });
  let changed = 0;
  for (const p of open) {
    let r;
    try { r = (await fetchRefundsByReference(p.refundReference!)).find((x) => x.reference === p.refundReference) ?? null; } catch { continue; }
    if (!r || r.status === p.refundStatus) continue;
    changed++;
    const outcome = refundOutcome(r.status);
    if (outcome === "done") {
      const claimed = await db.payment.updateMany({ where: { id: p.id, status: "SUCCESS" }, data: { status: "REFUNDED", refundStatus: "processed", refundedAt: new Date() } });
      if (claimed.count !== 1) continue; // another run finished it: emails already sent
      await db.$transaction([db.advertisementBooking.update({ where: { id: p.bookingId }, data: { status: "REFUNDED" } }), db.advertisement.updateMany({ where: { bookingId: p.bookingId }, data: { isActive: false } })]);
      await sendEmail(p.booking.advertiser.email, "Your ToriPulse refund has been processed", emailLayout("Refund processed", `<p>Your refund of <strong>${naira(p.amountKobo)}</strong> for booking <strong>${p.booking.reference}</strong> has been processed. It can take a few days to appear in your account.</p>`)).catch(() => null);
      await logAudit(null, "payments.refund_processed", "Payment", p.id);
    } else {
      await db.payment.update({ where: { id: p.id }, data: { refundStatus: r.status } });
      if (outcome === "failed" || outcome === "needs-attention") {
        await notifyAdvertisingTeam(outcome === "failed" ? "Refund failed" : "Refund needs attention", `<p>${outcome === "failed" ? "Paystack couldn't process this refund. The amount has been credited back to your Paystack balance, so you can retry it." : "Paystack needs more information to complete this refund. Open the refund in your Paystack dashboard to retry it with the customer's bank details."}</p>${table([row("Booking", p.booking.reference), row("Advertiser", p.booking.advertiser.companyName), row("Amount", naira(p.amountKobo)), row("Refund reference", p.refundReference!)])}`, `/admin/advertising/${p.bookingId}`);
        await logAudit(null, `payments.refund_${outcome}`, "Payment", p.id);
      }
    }
  }
  return { checked: open.length, changed };
}
