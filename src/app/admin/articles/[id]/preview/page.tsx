import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { optimizedUrl } from "@/lib/images";
import { bylineName } from "@/lib/content/byline";

export const metadata = { title: "Preview", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Preview({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("article.view_all");
  const a = await db.article.findUnique({ where: { id: (await params).id }, include: { category: true, featuredImage: true, author: { include: { user: { select: { fullName: true } } } }, editorial: true } });
  if (!a) notFound();
  return (
    <article className="mx-auto max-w-3xl px-4 py-8">
      <p className="mb-4 rounded bg-yellow-50 px-3 py-2 text-sm text-yellow-900">Preview — status: {a.status}. Not visible to the public{a.status === "PUBLISHED" ? " (this one is live)" : ""}.</p>
      <p className="text-sm font-semibold uppercase text-tp-green">{a.category.name}</p>
      <h1 className="mb-2 text-4xl font-extrabold leading-tight">{a.title}</h1>
      <p className="mb-4 text-lg text-tp-muted">{a.excerpt}</p>
      <p className="mb-6 text-sm text-tp-muted">By {bylineName(a)}</p>
      {a.featuredImage && /* eslint-disable-next-line @next/next/no-img-element */ <img src={optimizedUrl(a.featuredImage.url, 1200)} alt={a.featuredImage.altText ?? ""} className="mb-6 w-full rounded" />}
      <div className="tp-prose" dangerouslySetInnerHTML={{ __html: a.contentHtml }} />
    </article>
  );
}
