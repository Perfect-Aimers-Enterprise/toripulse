import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { ArticleForm } from "@/components/editor/ArticleForm";
import { articleFormOptions } from "@/lib/admin/article-form-data";
import { Flash } from "@/components/Flash";
import { restoreRevisionAction } from "@/lib/content/article-actions";

export const metadata = { title: "Edit article" };
export const dynamic = "force-dynamic";

export default async function EditArticle({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; ok?: string }> }) {
  const me = await requirePermission("article.edit");
  const [{ id }, { error, ok }] = await Promise.all([params, searchParams]);
  const a = await db.article.findUnique({
    where: { id },
    include: { tags: { include: { tag: true } }, featuredImage: true, revisions: { orderBy: { version: "desc" }, take: 20 } },
  });
  if (!a) notFound();
  const opts = await articleFormOptions(me);
  const opts = await articleFormOptions(me);
  console.log("OPTIONS SERIALIZATION TEST");
  console.log(JSON.stringify(opts));
  console.log("ARTICLE SERIALIZATION TEST");
  console.log(JSON.stringify(a));
  
  const editors = await db.user.findMany({ where: { id: { in: a.revisions.map((r) => r.editedById).filter((x): x is string => !!x) } }, select: { id: true, fullName: true } });
  const nameOf = (uid: string | null) => editors.find((e) => e.id === uid)?.fullName ?? "Unknown";

  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">Edit article</h1>
      <Flash error={error} ok={ok} />
      <ArticleForm {...opts} article={{
        id: a.id, title: a.title, slug: a.slug, excerpt: a.excerpt, contentHtml: a.contentHtml, contentJson: a.contentJson, status: a.status,
        categoryId: a.categoryId, byline: a.editorialId ? `identity:${a.editorialId}` : a.authorId ? `staff:${a.authorId}` : "", tags: a.tags.map((t) => t.tag.name),
        featuredImageId: a.featuredImageId, featuredImageUrl: a.featuredImage?.url ?? null,
        isFeatured: a.isFeatured, isTrending: a.isTrending, isEditorsPick: a.isEditorsPick, notifySubscribers: a.notifySubscribers,
        seoTitle: a.seoTitle ?? "", seoDescription: a.seoDescription ?? "", canonicalUrl: a.canonicalUrl ?? "", ogImageUrl: a.ogImageUrl ?? "",
        scheduledFor: a.scheduledFor?.toISOString() ?? null,
      }} />
      <section className="mt-10 rounded border border-tp-line bg-white p-4">
        <h2 className="mb-3 font-semibold">Revision history</h2>
        <ul className="divide-y divide-tp-line text-sm">
          {a.revisions.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>v{r.version} · {r.createdAt.toLocaleString("en-NG")} · {nameOf(r.editedById)}{r.note ? ` · ${r.note}` : ""}</span>
              <form action={restoreRevisionAction}><input type="hidden" name="articleId" value={a.id} /><input type="hidden" name="revisionId" value={r.id} /><button className="rounded border border-tp-line px-2.5 py-1 text-xs hover:bg-gray-50">Restore</button></form>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
