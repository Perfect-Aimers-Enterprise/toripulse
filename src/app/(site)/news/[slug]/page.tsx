import type { Metadata } from "next";
import { after } from "next/server";
import { claimAndDispatch } from "@/lib/notifications/dispatch";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getArticleBySlug, getRelated, authorName, authorHref } from "@/lib/content/queries";
import { Cover } from "@/components/site/Cover";
import { StoryCard, SectionHeading } from "@/components/site/ArticleCard";
import { AdSlot } from "@/components/ads/AdSlot";
import { splitAfterParagraph } from "@/lib/content/split-html";
import { CommentSection } from "@/components/comments/CommentSection";
import { LikeButton } from "@/components/comments/LikeButton";
import { ViewBeacon } from "@/components/site/ViewBeacon";
import { optimizedUrl } from "@/lib/images";
import { SITE_URL, articlePath, formatDate } from "@/lib/site";
import { BRAND } from "@/lib/brand";
import { LOGO } from "@/lib/brand-assets";

export const revalidate = 60; // cached; refreshed on publish/edit and at most every 60s
export function generateStaticParams() { return []; } // generated on first visit, then cached
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await getArticleBySlug((await params).slug);
  if (!a) return { title: "Story not found", robots: { index: false } };
  const title = a.seoTitle || a.title;
  const description = a.seoDescription || a.excerpt;
  const image = a.ogImageUrl || (a.featuredImage ? optimizedUrl(a.featuredImage.url, 1200) : `${SITE_URL}${LOGO.og}`); // branded fallback when a story has no image
  const url = a.canonicalUrl || `${SITE_URL}${articlePath(a.slug)}`;
  return {
    title, description, alternates: { canonical: url },
    openGraph: { type: "article", title, description, url, siteName: BRAND.name, publishedTime: a.publishedAt?.toISOString(), modifiedTime: a.updatedAt.toISOString(), authors: [authorName(a)], section: a.category.name, tags: a.tags.map((t) => t.tag.name), images: image ? [{ url: image, alt: a.featuredImage?.altText ?? a.title }] : undefined },
    twitter: { card: "summary_large_image", title, description, images: image ? [image] : undefined },
  };
}

const ld = (o: unknown) => JSON.stringify(o).replace(/</g, "\\u003c");

export default async function ArticlePage({ params }: Props) {
  const a = await getArticleBySlug((await params).slug);
  if (!a) notFound();
  if (!a.notifiedAt) after(() => claimAndDispatch(a.id)); // no-op unless freshly live and not yet announced
  const related = await getRelated(a.id, a.categoryId, a.tags.map((t) => t.tagId));
  const url = `${SITE_URL}${articlePath(a.slug)}`;
  const image = a.featuredImage ? optimizedUrl(a.featuredImage.url, 1200) : undefined;
  const share = encodeURIComponent(url), text = encodeURIComponent(a.title);

  const newsArticle = {
    "@context": "https://schema.org", "@type": "NewsArticle", headline: a.title.slice(0, 110), description: a.excerpt,
    image: image ? [image] : undefined, datePublished: a.publishedAt?.toISOString(), dateModified: a.updatedAt.toISOString(),
    author: { "@type": a.editorial ? "Organization" : "Person", name: authorName(a), ...(authorHref(a) && { url: `${SITE_URL}${authorHref(a)}` }) },
    publisher: { "@type": "Organization", name: BRAND.name, url: SITE_URL, logo: { "@type": "ImageObject", url: `${SITE_URL}${LOGO.square512}` } },
    mainEntityOfPage: { "@type": "WebPage", "@id": url }, articleSection: a.category.name,
  };
  const breadcrumbs = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: a.category.name, item: `${SITE_URL}/category/${a.category.slug}` },
      { "@type": "ListItem", position: 3, name: a.title, item: url },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(newsArticle) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(breadcrumbs) }} />
      <ViewBeacon articleId={a.id} />
      <AdSlot code="ARTICLE_TOP_BANNER" className="mb-6" />
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
      <article className="min-w-0 max-w-3xl">
        <nav aria-label="Breadcrumb" className="mb-3 text-sm text-tp-muted"><Link href="/" className="hover:underline">Home</Link> / <Link href={`/category/${a.category.slug}`} className="hover:underline">{a.category.name}</Link></nav>
        <h1 className="text-3xl font-extrabold leading-tight md:text-5xl">{a.title}</h1>
        <p className="mt-3 text-lg text-tp-muted md:text-xl">{a.excerpt}</p>
        <p className="mt-4 text-sm text-tp-muted">{authorHref(a) ? <Link href={authorHref(a)!} className="font-bold text-tp-ink hover:text-tp-green">{authorName(a)}</Link> : <strong className="text-tp-ink">{authorName(a)}</strong>} · Published {formatDate(a.publishedAt)}{a.updatedAt.getTime() - (a.publishedAt?.getTime() ?? 0) > 86400e3 && <> · Updated {formatDate(a.updatedAt)}</>}</p>
        {a.featuredImage && <Cover src={a.featuredImage.url} alt={a.featuredImage.altText ?? a.title} sizes="(min-width:768px) 768px, 100vw" priority className="mt-5 aspect-[16/9] w-full rounded" />}
        {(() => {
          const parts = splitAfterParagraph(a.contentHtml, 3);
          return parts ? (<>
            <div className="tp-prose mt-6" dangerouslySetInnerHTML={{ __html: parts[0] }} />
            <AdSlot code="ARTICLE_IN_CONTENT" className="my-6" />
            <div className="tp-prose" dangerouslySetInnerHTML={{ __html: parts[1] }} />
          </>) : <div className="tp-prose mt-6" dangerouslySetInnerHTML={{ __html: a.contentHtml }} />;
        })()}
        {a.tags.length > 0 && <ul className="mt-6 flex flex-wrap gap-2">{a.tags.map(({ tag }) => <li key={tag.id}><Link href={`/tag/${tag.slug}`} className="rounded-full border border-tp-line px-3 py-1 text-sm hover:border-tp-green hover:text-tp-green">#{tag.name}</Link></li>)}</ul>}
        <div className="mt-6 flex flex-wrap items-center gap-2 border-y border-tp-line py-3 text-sm">
          <LikeButton articleId={a.id} initialCount={a.likeCount} />
          <span className="ml-2 font-semibold">Share:</span>
          <a className="rounded bg-[#25D366] px-3 py-1 font-semibold text-white" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${text}%20${share}`}>WhatsApp</a>
          <a className="rounded bg-black px-3 py-1 font-semibold text-white" target="_blank" rel="noopener noreferrer" href={`https://twitter.com/intent/tweet?url=${share}&text=${text}`}>X</a>
          <a className="rounded bg-[#1877F2] px-3 py-1 font-semibold text-white" target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${share}`}>Facebook</a>
          <a className="rounded border border-tp-line px-3 py-1 font-semibold" href={`mailto:?subject=${text}&body=${share}`}>Email</a>
        </div>
        <CommentSection articleId={a.id} />
        <AdSlot code="ARTICLE_BETWEEN" className="mt-8" />
      </article>
      <aside className="hidden lg:block"><div className="sticky top-24"><AdSlot code="ARTICLE_SIDEBAR" /></div></aside>
      </div>
      {related.length > 0 && <section className="mt-12"><SectionHeading title="Related stories" /><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{related.map((r) => <StoryCard key={r.id} a={r} />)}</div></section>}
    </>
  );
}
