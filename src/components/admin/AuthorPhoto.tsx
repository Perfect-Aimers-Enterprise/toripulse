"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { prepareImage } from "@/lib/client-image";
import { removeAuthorPhotoAction } from "@/lib/admin/author-actions";
import { optimizedUrl } from "@/lib/images";

export function AuthorPhoto({ kind, id, url, name }: { kind: "staff" | "identity"; id: string; url: string | null; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function upload(file: File) {
    setBusy(true); setErr(null);
    try {
      const fd = new FormData(); fd.set("file", await prepareImage(file)); fd.set("id", id); fd.set("kind", kind);
      const res = await fetch("/api/admin/author-photo", { method: "POST", body: fd });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? "Upload failed");
      router.refresh();
    } catch (e) { setErr(e instanceof Error ? e.message : "Upload failed"); } finally { setBusy(false); }
  }
  return (
    <div className="flex items-center gap-3">
      {url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={optimizedUrl(url, 160)} alt={name} width={64} height={64} className="h-16 w-16 rounded-full object-cover" /> : <span aria-hidden className="flex h-16 w-16 items-center justify-center rounded-full bg-tp-brand/15 text-xl font-extrabold text-tp-green">{name.charAt(0)}</span>}
      <div className="space-y-1">
        <label className="inline-block cursor-pointer rounded border border-tp-line px-3 py-1.5 text-xs font-medium hover:bg-gray-50">{busy ? "Uploading…" : url ? "Replace photo" : "Upload photo"}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} /></label>
        {url && <form action={removeAuthorPhotoAction}><input type="hidden" name="id" value={id} /><input type="hidden" name="kind" value={kind} /><button className="block text-xs text-red-700 underline">Remove</button></form>}
        {err && <p role="alert" className="text-xs text-red-700">{err}</p>}
      </div>
    </div>
  );
}
