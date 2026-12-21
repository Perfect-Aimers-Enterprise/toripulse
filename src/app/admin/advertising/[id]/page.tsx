import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { Flash } from "@/components/Flash";
import { optimizedUrl } from "@/lib/images";
import { fmtDay, naira } from "@/lib/ads/dates";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { refundBookingAction, checkRefundStatusAction, approveBookingAction, rejectBookingAction, requestCorrectionAction, setCampaignActiveAction, extendCampaignAction, editAdvertisementAction, markRefundedAction } from "@/lib/ads/admin-actions";

export const metadata = { title: "Booking" };
export const dynamic = "force-dynamic";
const input = "w-full rounded border border-tp-line px-3 py-2 text-sm";
const btn = "rounded border border-tp-line px-3 py-1.5 text-sm font-medium hover:bg-gray-50";
const card = "rounded border border-tp-line bg-white p-4";

export default async function BookingDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string }> }) {
  const me = await requirePermission("ads.manage");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const b = await db.advertisementBooking.findUnique({ where: { id }, include: { advertiser: true, slot: true, advertisement: true, payments: { include: { allocations: { include: { subaccount: true } } }, orderBy: { createdAt: "desc" } } } });
  if (!b) notFound();
  const ad = b.advertisement;
  const paid = b.payments.some((p) => p.status === "SUCCESS");
  const canMoney = me.isOwner || me.permissions.has("finance.view");
  const refundable = b.payments.find((p) => p.status === "SUCCESS");
  const refunding = b.payments.find((p) => p.refundStatus && p.refundStatus !== "failed" && p.status !== "REFUNDED");
  const canRefund = me.isOwner || me.permissions.has("payments.refund");
  const ctr = ad && ad.impressions > 0 ? ((ad.clicks / ad.impressions) * 100).toFixed(2) + "%" : "—";

  return (
    <>
      <h1 className="mb-1 text-2xl font-bold">{b.advertiser.companyName}</h1>
      <p className="mb-4 text-sm text-tp-muted">{b.reference} · {b.status.replace(/_/g, " ").toLowerCase()}</p>
      <Flash error={sp.error} ok={sp.ok} />
      {b.adminNotes?.startsWith("DATE CONFLICT") && <p className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800">{b.adminNotes}</p>}

      <div className="grid gap-5 lg:grid-cols-2">
        <section className={card}><h2 className="mb-2 font-semibold">Campaign</h2>
          <dl className="grid grid-cols-[120px_1fr] gap-y-1 text-sm"><dt className="text-tp-muted">Placement</dt><dd>{b.slot.name} ({b.slot.width}×{b.slot.height})</dd><dt className="text-tp-muted">Dates</dt><dd>{fmtDay(b.startDate)} – {fmtDay(new Date(b.endDate.getTime() - 86400000))} ({b.durationDays} days)</dd><dt className="text-tp-muted">Total</dt><dd>{naira(b.totalKobo)}</dd><dt className="text-tp-muted">Impressions</dt><dd>{ad?.impressions ?? 0}</dd><dt className="text-tp-muted">Clicks</dt><dd>{ad?.clicks ?? 0} (CTR {ctr})</dd></dl>
          {b.notes && <p className="mt-2 text-sm"><span className="text-tp-muted">Advertiser notes:</span> {b.notes}</p>}</section>
        <section className={card}><h2 className="mb-2 font-semibold">Advertiser</h2>
          <dl className="grid grid-cols-[120px_1fr] gap-y-1 text-sm"><dt className="text-tp-muted">Contact</dt><dd>{b.advertiser.contactName}</dd><dt className="text-tp-muted">Email</dt><dd><a className="text-tp-green" href={`mailto:${b.advertiser.email}`}>{b.advertiser.email}</a></dd><dt className="text-tp-muted">Phone</dt><dd>{b.advertiser.phone}</dd></dl></section>
      </div>

      {ad && <section className={`${card} mt-5`}><h2 className="mb-2 font-semibold">Advertisement</h2>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={optimizedUrl(ad.imageUrl, 900)} alt={ad.title} className="mb-3 max-w-full rounded border border-tp-line" />
        <p className="mb-3 text-sm">Destination: <a href={ad.destinationUrl} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-tp-green underline">{ad.destinationUrl}</a> — open it and check it before approving.</p>
        <form action={editAdvertisementAction} className="grid gap-2 md:grid-cols-2"><input type="hidden" name="id" value={b.id} />
          <label className="text-sm font-medium">Title<input name="title" defaultValue={ad.title} className={input} /></label>
          <label className="text-sm font-medium">Destination URL<input name="destinationUrl" type="url" defaultValue={ad.destinationUrl} className={input} /></label>
          <label className="text-sm font-medium md:col-span-2">Description<input name="description" defaultValue={ad.description ?? ""} className={input} /></label>
          <label className="text-sm font-medium md:col-span-2">Internal notes<textarea name="adminNotes" defaultValue={b.adminNotes ?? ""} rows={2} className={input} /></label>
          <button className={`${btn} w-fit`}>Save details</button></form></section>}

      <section className={`${card} mt-5`}><h2 className="mb-3 font-semibold">Actions</h2>
        <div className="flex flex-wrap gap-2">
          {b.status === "AWAITING_APPROVAL" && paid && <form action={approveBookingAction}><input type="hidden" name="id" value={b.id} /><button className="rounded bg-tp-green px-4 py-1.5 text-sm font-semibold text-white">Approve</button></form>}
          {["APPROVED", "ACTIVE"].includes(b.status) && <form action={setCampaignActiveAction}><input type="hidden" name="id" value={b.id} /><button className={btn}>Pause campaign</button></form>}
          {b.status === "PAUSED" && <form action={setCampaignActiveAction}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="resume" value="1" /><button className={btn}>Resume campaign</button></form>}
          {["APPROVED", "ACTIVE", "PAUSED", "EXPIRED"].includes(b.status) && <form action={extendCampaignAction} className="flex gap-1"><input type="hidden" name="id" value={b.id} /><input name="days" type="number" min={1} max={180} defaultValue={7} className="w-20 rounded border border-tp-line px-2 py-1.5 text-sm" /><button className={btn}>Extend (days)</button></form>}
          {canMoney && ["REJECTED", "EXPIRED", "CORRECTION_REQUESTED", "AWAITING_APPROVAL"].includes(b.status) && paid && <form action={markRefundedAction}><input type="hidden" name="id" value={b.id} /><button className={btn}>Mark refunded</button></form>}
        </div>
        {["AWAITING_APPROVAL", "CORRECTION_REQUESTED"].includes(b.status) && (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <form action={requestCorrectionAction} className="space-y-2"><input type="hidden" name="id" value={b.id} /><label className="text-sm font-medium">Request corrections<textarea name="message" required minLength={5} maxLength={500} rows={3} placeholder="What should the advertiser change?" className={input} /></label><button className={btn}>Send to advertiser</button></form>
            <form action={rejectBookingAction} className="space-y-2"><input type="hidden" name="id" value={b.id} /><label className="text-sm font-medium">Reject (refund required)<textarea name="reason" required minLength={5} maxLength={500} rows={3} placeholder="Reason shown to the advertiser" className={input} /></label><button className={`${btn} text-red-700`}>Reject booking</button></form>
          </div>)}
        {!paid && b.status === "AWAITING_APPROVAL" && <p className="mt-3 text-sm text-red-700">No verified payment is recorded for this booking.</p>}
      </section>

      {canRefund && (refundable || refunding) && (
        <section className={`${card} mt-5 border-red-100`}><h2 className="mb-2 font-semibold">Refund</h2>
          {refunding ? (<div className="text-sm"><p>Refund <strong>{refunding.refundStatus}</strong> with Paystack ({refunding.refundReference}). Refunds can take a few business days; the status updates automatically.</p>
            <form action={checkRefundStatusAction} className="mt-2"><input type="hidden" name="id" value={b.id} /><button className={btn}>Check status now</button></form></div>)
          : (<form action={refundBookingAction} className="space-y-2"><input type="hidden" name="id" value={b.id} />
              <p className="text-sm text-tp-muted">Refunds the full {naira(refundable!.amountKobo)} to the advertiser's original payment method through Paystack, takes the ad down at once, and emails them. This can't be undone. For partial refunds, use the Paystack dashboard.</p>
              {refundable!.refundStatus === "failed" && <p className="text-sm text-red-700">The previous refund attempt failed; you can try again.</p>}
              <label className="block text-sm font-medium">Reason (kept internally)<input name="reason" required minLength={5} maxLength={300} className={input} /></label>
              <ConfirmButton message={`Refund ${naira(refundable!.amountKobo)} to ${b.advertiser.companyName} via Paystack? This can't be undone.`} className="rounded bg-red-700 px-4 py-2 text-sm font-semibold text-white">Refund via Paystack</ConfirmButton></form>)}
        </section>)}

      {canMoney && <section className={`${card} mt-5`}><h2 className="mb-2 font-semibold">Payments</h2>
        {b.payments.map((p) => (<div key={p.id} className="mb-3 border-b border-tp-line pb-3 text-sm last:border-0"><p><strong>{p.reference}</strong> · {naira(p.amountKobo)} · {p.status.toLowerCase()}{p.verifiedAt && ` · verified ${p.verifiedAt.toLocaleString("en-NG")}`}{p.refundStatus && ` · refund ${p.refundStatus}`}{p.failureReason && ` · ${p.failureReason}`}</p>
          {p.allocations.length > 0 && <ul className="mt-1 text-xs text-tp-muted">{p.allocations.map((a) => <li key={a.id}>{a.subaccount.label} ({a.sharePercent}%): {naira(a.amountKobo)} before Paystack fees</li>)}</ul>}</div>))}
      </section>}
    </>
  );
}
