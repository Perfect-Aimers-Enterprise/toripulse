import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { Flash } from "@/components/Flash";
import { createSlotAction, updateSlotAction, deleteSlotAction } from "@/lib/ads/slot-actions";

export const metadata = { title: "Advertising slots" };
export const dynamic = "force-dynamic";
const input = "w-full rounded border border-tp-line px-2.5 py-2 text-sm";
const lbl = "block text-xs font-semibold uppercase tracking-wide text-tp-muted";

type S = { code?: string; name?: string; description?: string | null; width?: number; height?: number; pricePerDayKobo?: number; allowedDurationsDays?: number[]; priority?: number; isAvailable?: boolean; adsenseEnabled?: boolean; adsenseSlotId?: string | null };

function Fields({ s }: { s?: S }) {
  return (
    <div className="grid gap-3 md:grid-cols-4">
      <label className={`${lbl} md:col-span-2`}>Name<input name="name" defaultValue={s?.name} required className={input} /></label>
      <label className={lbl}>Price per day (₦)<input name="priceNaira" type="number" min={0} step="0.01" defaultValue={s?.pricePerDayKobo !== undefined ? s.pricePerDayKobo / 100 : ""} required className={input} /></label>
      <label className={lbl}>Display priority<input name="priority" type="number" min={0} max={100} defaultValue={s?.priority ?? 0} className={input} /></label>
      <label className={lbl}>Width (px)<input name="width" type="number" defaultValue={s?.width} required className={input} /></label>
      <label className={lbl}>Height (px)<input name="height" type="number" defaultValue={s?.height} required className={input} /></label>
      <label className={`${lbl} md:col-span-2`}>Booking durations (days, comma separated)<input name="durations" defaultValue={(s?.allowedDurationsDays ?? [7, 14, 30]).join(", ")} className={input} /></label>
      <label className={`${lbl} md:col-span-4`}>Description<input name="description" defaultValue={s?.description ?? ""} className={input} /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isAvailable" defaultChecked={s?.isAvailable ?? true} /> Available for booking</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="adsenseEnabled" defaultChecked={s?.adsenseEnabled ?? false} /> Show Google AdSense when no paid ad</label>
      <label className={`${lbl} md:col-span-2`}>AdSense ad unit (slot) ID<input name="adsenseSlotId" defaultValue={s?.adsenseSlotId ?? ""} placeholder="e.g. 1234567890" className={input} /></label>
    </div>
  );
}

export default async function SlotsPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requirePermission("ads.slots.manage");
  const sp = await searchParams;
  const slots = await db.advertisementSlot.findMany({ orderBy: [{ priority: "desc" }, { name: "asc" }], include: { _count: { select: { bookings: true } } } });
  return (
    <>
      <h1 className="mb-2 text-2xl font-bold">Advertising slots</h1>
      <p className="mb-6 text-sm text-tp-muted">Set the price and rules for every placement. Price changes apply to new bookings only. Slots with a price of ₦0 can't be booked online.</p>
      <Flash error={sp.error} ok={sp.ok} />
      <div className="space-y-3">
        {slots.map((s) => (
          <details key={s.id} className="rounded border border-tp-line bg-white p-4">
            <summary className="cursor-pointer font-medium">{s.name} <span className="ml-2 font-mono text-xs font-normal text-tp-muted">{s.code}</span> <span className="ml-2 text-xs font-normal text-tp-muted">{s.width}×{s.height} · ₦{(s.pricePerDayKobo / 100).toLocaleString("en-NG")}/day · {s._count.bookings} booking{s._count.bookings === 1 ? "" : "s"}{!s.isAvailable && " · unavailable"}</span></summary>
            <form action={updateSlotAction} className="mt-4 space-y-3"><input type="hidden" name="id" value={s.id} /><Fields s={s} /><button className="rounded bg-tp-green px-4 py-2 text-sm font-semibold text-white">Save slot</button></form>
            {s._count.bookings === 0 && <form action={deleteSlotAction} className="mt-2"><input type="hidden" name="id" value={s.id} /><button className="rounded border border-tp-line px-3 py-1.5 text-xs text-red-700">Delete slot</button></form>}
          </details>
        ))}
      </div>
      <section className="mt-8 rounded border border-tp-line bg-white p-4"><h2 className="mb-1 font-semibold">Add a slot</h2>
        <p className="mb-3 text-xs text-tp-muted">New slot IDs only appear on the site once a developer places the matching <code>&lt;AdSlot code="…" /&gt;</code> component in a page.</p>
        <form action={createSlotAction} className="space-y-3"><label className={lbl}>Slot ID (letters, numbers, underscores)<input name="code" required pattern="[A-Za-z0-9_]{3,40}" className={`${input} max-w-xs font-mono`} /></label><Fields /><button className="rounded bg-tp-green px-4 py-2 text-sm font-semibold text-white">Create slot</button></form></section>
    </>
  );
}
