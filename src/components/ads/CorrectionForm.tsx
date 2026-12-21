"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { prepareImage } from "@/lib/client-image";

const f = "mt-1 w-full rounded border border-tp-line px-3 py-2.5 outline-none focus:border-tp-green";

export function CorrectionForm({ token, title, url, slot }: { token: string; title: string; url: string; slot: { width: number; height: number } }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(null);
    try {
      const fd = new FormData(e.currentTarget);
      const file = fd.get("banner");
      if (file instanceof File && file.size) fd.set("banner", await prepareImage(file)); else fd.delete("banner");
      const res = await fetch(`/api/advertise/manage/${encodeURIComponent(token)}`, { method: "POST", body: fd });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Something went wrong.");
      router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong."); setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block text-sm font-medium">Advertisement title<input name="adTitle" defaultValue={title} required maxLength={100} className={f} /></label>
      <label className="block text-sm font-medium">Destination URL<input name="destinationUrl" type="url" defaultValue={url} required className={f} /></label>
      <label className="block text-sm font-medium">New banner (optional, {slot.width} × {slot.height} px)<input name="banner" type="file" accept="image/jpeg,image/png,image/webp,image/gif" className={f} /></label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="rounded bg-tp-green px-5 py-2.5 font-semibold text-white disabled:opacity-60">{busy ? "Submitting…" : "Resubmit for review"}</button>
    </form>
  );
}
