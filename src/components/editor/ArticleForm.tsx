"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RichTextEditor, type EditorSnapshot } from "./RichTextEditor";
import { saveArticleAction } from "@/lib/content/article-actions";
import { optimizedUrl } from "@/lib/images";
import { prepareImage } from "@/lib/client-image";

export type ArticleFormProps = {
  article?: {
    id: string; title: string; slug: string; excerpt: string; contentHtml: string; contentJson: unknown; status: string;
    categoryId: string; byline: string; tags: string[]; featuredImageId: string | null; featuredImageUrl: string | null;
    isFeatured: boolean; isTrending: boolean; isEditorsPick: boolean; notifySubscribers: boolean;
    seoTitle: string; seoDescription: string; canonicalUrl: string; ogImageUrl: string; scheduledFor: string | null;
  };
  categories: { id: string; name: string }[];
  authors: { value: string; name: string }[];
  defaultAuthor: string;
  can: { publish: boolean; submit: boolean };
};

const field = "w-full rounded border border-tp-line px-3 py-2 text-sm outline-none focus:border-tp-green";
const label = "mb-1 block text-xs font-semibold uppercase tracking-wide text-tp-muted";
const toLocalInput = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");

export function ArticleForm({ article, categories, authors, defaultAuthor, can }: ArticleFormProps) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const snap = useRef<EditorSnapshot>({ html: article?.contentHtml ?? "", json: article?.contentJson });
  const idRef = useRef(article?.id);
  const [feat, setFeat] = useState({ id: article?.featuredImageId ?? null, url: article?.featuredImageUrl ?? null });
  const [uploading, setUploading] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const live = article ? ["PUBLISHED", "SCHEDULED"].includes(article.status) : false;

  async function uploadFeatured(file: File) {
    const alt = window.prompt("Alt text for the featured image:", "") ?? "";
    setUploading(true); setMsg(null);
    try {
      const fd = new FormData(); fd.set("file", await prepareImage(file)); fd.set("alt", alt);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Upload failed");
      setFeat({ id: body.id, url: body.url });
    } catch (e) { setMsg({ kind: "error", text: e instanceof Error ? e.message : "Upload failed" }); }
    finally { setUploading(false); }
  }

  function submit(intent: "draft" | "submit" | "publish" | "schedule") {
    const f = new FormData(formRef.current!);
    const g = (k: string) => String(f.get(k) ?? "");
    setMsg(null);
    start(async () => {
      const res = await saveArticleAction({
        id: idRef.current, intent,
        title: g("title"), slug: g("slug") || undefined, excerpt: g("excerpt"),
        contentHtml: snap.current.html, contentJson: snap.current.json,
        categoryId: g("categoryId"),
        tags: g("tags").split(",").map((t) => t.trim()).filter(Boolean),
        byline: g("byline") || null, featuredImageId: feat.id,
        isFeatured: f.get("isFeatured") === "on", isTrending: f.get("isTrending") === "on", isEditorsPick: f.get("isEditorsPick") === "on", notifySubscribers: f.get("notifySubscribers") === "on",
        seoTitle: g("seoTitle"), seoDescription: g("seoDescription"), canonicalUrl: g("canonicalUrl"), ogImageUrl: g("ogImageUrl"),
        scheduledFor: g("scheduledFor") ? new Date(g("scheduledFor")).toISOString() : undefined,
      });
      if (!res.ok) { setMsg({ kind: "error", text: res.error }); return; }
      const created = !idRef.current;
      idRef.current = res.id;
      setMsg({ kind: "ok", text: intent === "draft" ? "Saved." : intent === "submit" ? "Submitted for review." : intent === "schedule" ? "Scheduled." : "Published." });
      if (created) router.replace(`/admin/articles/${res.id}`); else router.refresh();
    });
  }

  return (
    <form ref={formRef} onSubmit={(e) => e.preventDefault()} className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-4">
        <div><label className={label} htmlFor="title">Headline</label><input id="title" name="title" defaultValue={article?.title} required maxLength={180} className={`${field} text-lg font-semibold`} /></div>
        <div><label className={label} htmlFor="excerpt">Summary (shown on cards and in search results)</label><textarea id="excerpt" name="excerpt" defaultValue={article?.excerpt} rows={3} maxLength={300} className={field} /></div>
        <div><span className={label}>Story</span>
          <RichTextEditor initialJson={article?.contentJson} initialHtml={article?.contentHtml} onChange={(s) => (snap.current = s)} /></div>
        <details className="rounded border border-tp-line bg-white p-4">
          <summary className="cursor-pointer text-sm font-semibold">Search &amp; social (SEO)</summary>
          <div className="mt-3 space-y-3">
            <div><label className={label} htmlFor="slug">URL slug</label><input id="slug" name="slug" defaultValue={article?.slug} placeholder="auto-generated from headline" className={field} /></div>
            <div><label className={label} htmlFor="seoTitle">SEO title (max 70)</label><input id="seoTitle" name="seoTitle" defaultValue={article?.seoTitle} maxLength={70} className={field} /></div>
            <div><label className={label} htmlFor="seoDescription">SEO description (max 170)</label><textarea id="seoDescription" name="seoDescription" defaultValue={article?.seoDescription} maxLength={170} rows={2} className={field} /></div>
            <div><label className={label} htmlFor="canonicalUrl">Canonical URL (only if republishing elsewhere)</label><input id="canonicalUrl" name="canonicalUrl" defaultValue={article?.canonicalUrl} type="url" className={field} /></div>
            <div><label className={label} htmlFor="ogImageUrl">Open Graph image URL (defaults to featured image)</label><input id="ogImageUrl" name="ogImageUrl" defaultValue={article?.ogImageUrl} type="url" className={field} /></div>
          </div>
        </details>
      </div>

      <aside className="space-y-4">
        <div className="rounded border border-tp-line bg-white p-4 space-y-2">
          <div className="text-sm">Status: <strong>{article?.status ?? "NEW"}</strong></div>
          {msg && <p role={msg.kind === "error" ? "alert" : "status"} className={`rounded px-2 py-1.5 text-sm ${msg.kind === "error" ? "bg-red-50 text-red-800" : "bg-green-50 text-tp-green-dark"}`}>{msg.text}</p>}
          <button type="button" disabled={pending} onClick={() => submit("draft")} className="w-full rounded border border-tp-green px-3 py-2 text-sm font-semibold text-tp-green disabled:opacity-60">{live ? "Save changes" : "Save draft"}</button>
          {!live && can.submit && !can.publish && <button type="button" disabled={pending} onClick={() => submit("submit")} className="w-full rounded bg-tp-green px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">Submit for review</button>}
          {can.publish && (
            <>
              <button type="button" disabled={pending} onClick={() => submit("publish")} className="w-full rounded bg-tp-green px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">{article?.status === "PUBLISHED" ? "Update live article" : "Publish now"}</button>
              <div className="border-t border-tp-line pt-2">
                <label className={label} htmlFor="scheduledFor">Schedule for</label>
                <input id="scheduledFor" name="scheduledFor" type="datetime-local" defaultValue={toLocalInput(article?.scheduledFor ?? null)} className={field} />
                <button type="button" disabled={pending} onClick={() => submit("schedule")} className="mt-2 w-full rounded border border-tp-line px-3 py-2 text-sm font-semibold disabled:opacity-60">Schedule</button>
              </div>
            </>
          )}
          {idRef.current && <a href={`/admin/articles/${idRef.current}/preview`} target="_blank" className="block text-center text-sm text-tp-green underline">Preview</a>}
        </div>

        <div className="rounded border border-tp-line bg-white p-4 space-y-3">
          <div><label className={label} htmlFor="categoryId">Category</label>
            <select id="categoryId" name="categoryId" defaultValue={article?.categoryId ?? ""} className={field}><option value="">Select…</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div><label className={label} htmlFor="tags">Tags (comma separated)</label><input id="tags" name="tags" defaultValue={article?.tags.join(", ")} className={field} /></div>
          <div><label className={label} htmlFor="byline">Byline</label>
            <select id="byline" name="byline" defaultValue={article?.byline || defaultAuthor} className={field}>{authors.map((a) => <option key={a.value} value={a.value}>{a.name}</option>)}</select></div>
        </div>

        <div className="rounded border border-tp-line bg-white p-4">
          <span className={label}>Featured image</span>
          {feat.url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={optimizedUrl(feat.url, 600)} alt="" className="mb-2 w-full rounded" />}
          <label className="block cursor-pointer rounded border border-dashed border-tp-line px-3 py-2 text-center text-sm hover:bg-gray-50">
            {uploading ? "Compressing & uploading…" : feat.url ? "Replace image" : "Upload image"}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadFeatured(f); }} />
          </label>
        </div>

        {can.publish && (
          <div className="rounded border border-tp-line bg-white p-4 space-y-1.5 text-sm">
            <span className={label}>Homepage placement</span>
            <label className="flex gap-2"><input type="checkbox" name="isFeatured" defaultChecked={article?.isFeatured} /> Featured (lead story)</label>
            <label className="flex gap-2"><input type="checkbox" name="isTrending" defaultChecked={article?.isTrending} /> Trending</label>
            <label className="flex gap-2"><input type="checkbox" name="isEditorsPick" defaultChecked={article?.isEditorsPick} /> Editor&apos;s pick</label>
            <label className="flex gap-2 border-t border-tp-line pt-2"><input type="checkbox" name="notifySubscribers" defaultChecked={article?.notifySubscribers} /> <span>Email newsletter subscribers about this story<span className="block text-xs text-tp-muted">Sent once, the first time it goes live. Reader notifications on the site are always sent.</span></span></label>
          </div>
        )}
      </aside>
    </form>
  );
}
