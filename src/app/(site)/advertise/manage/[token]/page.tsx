import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { CorrectionForm } from "@/components/ads/CorrectionForm";
import { optimizedUrl } from "@/lib/images";
import { fmtDay, naira } from "@/lib/ads/dates";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your advertising booking", robots: { index: false, follow: false } };

const STATUS: Record<string, [string, string]> = {
  PENDING_PAYMENT: ["Awaiting payment", "We haven't received your payment yet. Unpaid bookings are released after 30 minutes; you can book again at any time."],
  AWAITING_APPROVAL: ["Paid — awaiting review", "Thank you. Our team is reviewing your advertisement and will email you shortly."],
  CORRECTION_REQUESTED: ["Changes requested", "Please update your advertisement as described below and resubmit it."],
  APPROVED: ["Approved", "Your advertisement is approved and will run on your start date."],
  ACTIVE: ["Live", "Your advertisement is running now."],
  PAUSED: ["Paused", "Your campaign has been paused. Contact us if you have questions."],
  REJECTED: ["Not approved", "We couldn't approve this advertisement. Our finance team will arrange your refund, and we'll email you the details."],
  EXPIRED: ["Finished", "This campaign has ended."],
  REFUNDED: ["Refunded", "This booking has been refunded."],
};

export default async function ManagePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ payment?: string }> }) {
  const [{ token }, { payment }] = await Promise.all([params, searchParams]);
  const b = await db.advertisementBooking.findUnique({ where: { accessToken: token }, include: { slot: true, advertiser: true, advertisement: true, payments: { orderBy: { createdAt: "desc" }, take: 1 } } });
  if (!b) notFound();
  const [label, help] = STATUS[b.status] ?? [b.status, ""];
  const pay = b.payments[0];
  return (
    <div className="mx-auto max-w-2xl">
      {payment === "success" && <p role="status" className="mb-4 rounded bg-green-50 p-3 font-medium text-tp-green-dark">Payment received — thank you! A receipt has been emailed to you.</p>}
      {payment === "pending" && <p role="status" className="mb-4 rounded bg-yellow-50 p-3 text-yellow-900">Your payment is still being confirmed. Refresh this page in a minute.</p>}
      <h1 className="mb-1 text-3xl font-extrabold">Your booking</h1>
      <p className="mb-6 text-sm text-tp-muted">Reference {b.reference}</p>
      <div className="mb-6 rounded border border-tp-line bg-white p-5">
        <p className="text-sm font-semibold uppercase tracking-wide text-tp-green">{label}</p>
        <p className="mt-1">{help}</p>
        {b.status === "CORRECTION_REQUESTED" && b.adminNotes && <p className="mt-3 rounded bg-yellow-50 p-3 text-sm text-yellow-900"><strong>From our team:</strong> {b.adminNotes}</p>}
      </div>
      <dl className="mb-6 grid grid-cols-2 gap-y-2 text-sm">
        <dt className="text-tp-muted">Placement</dt><dd className="font-medium">{b.slot.name} ({b.slot.width}×{b.slot.height})</dd>
        <dt className="text-tp-muted">Campaign</dt><dd className="font-medium">{fmtDay(b.startDate)} – {fmtDay(new Date(b.endDate.getTime() - 86400000))} ({b.durationDays} days)</dd>
        <dt className="text-tp-muted">Total</dt><dd className="font-medium">{naira(b.totalKobo)}</dd>
        <dt className="text-tp-muted">Payment</dt><dd className="font-medium">{pay ? pay.status === "SUCCESS" ? "Paid" : pay.status === "INITIALIZED" ? "Not completed" : pay.status.toLowerCase() : "—"}</dd>
      </dl>
      {b.advertisement && (
        <div className="mb-8"><p className="mb-2 text-sm font-semibold">{b.advertisement.title}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={optimizedUrl(b.advertisement.imageUrl, 800)} alt={b.advertisement.title} className="max-w-full rounded border border-tp-line" /></div>
      )}
      {b.status === "CORRECTION_REQUESTED" && b.advertisement && <section><h2 className="mb-3 text-xl font-bold">Update your advertisement</h2><CorrectionForm token={token} title={b.advertisement.title} url={b.advertisement.destinationUrl} slot={b.slot} /></section>}
    </div>
  );
}
