"use client";

import { useEffect, useMemo, useState } from "react";
import { prepareImage } from "@/lib/client-image";
import { naira } from "@/lib/ads/dates";

export type BookableSlot = { code: string; name: string; description: string | null; width: number; height: number; pricePerDayKobo: number; allowedDurationsDays: number[] };

const f = "mt-1 w-full rounded border border-tp-line px-3 py-2.5 text-base outline-none focus:border-tp-green focus:ring-2 focus:ring-tp-green/20";
const l = "block text-sm font-medium";

export function BookingForm({ slots, initialCode, tomorrow }: { slots: BookableSlot[]; initialCode?: string; tomorrow: string }) {
  const [code, setCode] = useState(slots.find((s) => s.code === initialCode)?.code ?? slots[0]?.code ?? "");
  const slot = slots.find((s) => s.code === code);
  const [days, setDays] = useState(slot?.allowedDurationsDays[0] ?? 7);
  const [booked, setBooked] = useState<{ from: string; to: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [fileNote, setFileNote] = useState<string | null>(null);

  useEffect(() => { if (slot && !slot.allowedDurationsDays.includes(days)) setDays(slot.allowedDurationsDays[0]); }, [slot, days]);
  useEffect(() => {
    if (!code) return;
    let off = false;
    fetch(`/api/advertise/availability?slot=${encodeURIComponent(code)}`).then((r) => r.json()).then((j) => !off && setBooked(j.booked ?? [])).catch(() => {});
    return () => { off = true; };
  }, [code]);
  const total = useMemo(() => (slot ? slot.pricePerDayKobo * days : 0), [slot, days]);

  async function checkFile(file: File | undefined) {
    setFileNote(null);
    if (!file || !slot) return;
    try {
      const bmp = await createImageBitmap(file);
      const ok = Math.abs(bmp.width / bmp.height - slot.width / slot.height) / (slot.width / slot.height) <= 0.03 && bmp.width >= slot.width;
      setFileNote(ok ? `✓ ${bmp.width} × ${bmp.height} px — good.` : `This image is ${bmp.width} × ${bmp.height} px. It must be ${slot.width} × ${slot.height} px (or the same proportions, at least ${slot.width} px wide).`);
    } catch { /* GIFs etc: the server checks */ }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null); setBusy(true);
    try {
      const fd = new FormData(e.currentTarget);
      const file = fd.get("banner");
      if (!(file instanceof File) || !file.size) throw new Error("Please upload your banner image.");
      fd.set("banner", await prepareImage(file));
      fd.set("slotCode", code); fd.set("durationDays", String(days));
      const res = await fetch("/api/advertise/book", { method: "POST", body: fd });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Something went wrong. Please try again.");
      window.location.href = body.url; // Paystack hosted checkout
    } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong."); setBusy(false); }
  }

  if (!slot) return <p>No placements are available for booking right now.</p>;
  return (
    <form onSubmit={submit} className="space-y-8">
      <fieldset className="space-y-4"><legend className="mb-1 text-lg font-bold">1. Placement &amp; dates</legend>
        <label className={l}>Placement
          <select value={code} onChange={(e) => setCode(e.target.value)} className={f}>{slots.map((s) => <option key={s.code} value={s.code}>{s.name} — {s.width}×{s.height}px — {naira(s.pricePerDayKobo)}/day</option>)}</select></label>
        {slot.description && <p className="text-sm text-tp-muted">{slot.description}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={l}>Start date<input name="startDate" type="date" required min={tomorrow} className={f} /></label>
          <label className={l}>Duration<select value={days} onChange={(e) => setDays(Number(e.target.value))} className={f}>{slot.allowedDurationsDays.map((d) => <option key={d} value={d}>{d} days</option>)}</select></label>
        </div>
        {booked.length > 0 && <p className="rounded bg-yellow-50 p-3 text-sm text-yellow-900"><strong>Already booked:</strong> {booked.map((b) => `${b.from} to ${b.to}`).join(" · ")}. Choose dates outside these ranges.</p>}
        <div className="rounded border border-tp-green/30 bg-green-50 p-4"><p className="text-sm text-tp-muted">{naira(slot.pricePerDayKobo)} × {days} days</p><p className="text-2xl font-extrabold text-tp-green-dark">{naira(total)}</p></div>
      </fieldset>

      <fieldset className="space-y-4"><legend className="mb-1 text-lg font-bold">2. Your advertisement</legend>
        <label className={l}>Advertisement title<input name="adTitle" required maxLength={100} className={f} /></label>
        <label className={l}>Description (optional)<textarea name="adDescription" maxLength={500} rows={2} className={f} /></label>
        <label className={l}>Destination URL (must start with https://)<input name="destinationUrl" type="url" required placeholder="https://" className={f} /></label>
        <label className={l}>Banner image — {slot.width} × {slot.height} px<input name="banner" type="file" required accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => checkFile(e.target.files?.[0])} className={`${f} file:mr-3 file:rounded file:border-0 file:bg-tp-green file:px-3 file:py-1.5 file:text-white`} /></label>
        {fileNote && <p className={`text-sm ${fileNote.startsWith("✓") ? "text-tp-green-dark" : "text-red-700"}`}>{fileNote}</p>}
        <p className="text-xs text-tp-muted">Images are compressed automatically. All advertisements are reviewed and must be lawful, honest and not misleading.</p>
      </fieldset>

      <fieldset className="space-y-4"><legend className="mb-1 text-lg font-bold">3. About you</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={l}>Business / company name<input name="companyName" required maxLength={120} className={f} /></label>
          <label className={l}>Contact person<input name="contactName" required maxLength={80} autoComplete="name" className={f} /></label>
          <label className={l}>Email<input name="email" type="email" required autoComplete="email" className={f} /></label>
          <label className={l}>Phone<input name="phone" type="tel" required autoComplete="tel" className={f} /></label>
        </div>
        <label className={l}>Anything else we should know? (optional)<textarea name="notes" maxLength={1000} rows={3} className={f} /></label>
      </fieldset>

      {error && <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <button disabled={busy} className="w-full rounded bg-tp-green px-6 py-3.5 text-lg font-bold text-white hover:bg-tp-green-dark disabled:opacity-60 sm:w-auto">{busy ? "Preparing payment…" : `Pay ${naira(total)} securely with Paystack`}</button>
      <p className="text-xs text-tp-muted">You'll be taken to Paystack to pay. Your advertisement only goes live after payment is confirmed and our team approves it.</p>
    </form>
  );
}
