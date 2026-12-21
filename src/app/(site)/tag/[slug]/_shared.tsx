import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTagPage, MIN_TAG_STORIES } from "@/lib/content/queries";
import { Listing } from "@/components/site/Listing";
import { SITE_URL } from "@/lib/site";
import { pageHref } from "@/lib/pagination";
import { BRAND } from "@/lib/brand";

export async function tagMetadata(slug: string, page: number): Promise<Metadata> {
  const data = await getTagPage(slug, page);
  if (!data) return { title: "Topic not found", robots: { index: false } };
  return {
    title: `${data.tag.name} — latest stories${page > 1 ? ` – Page ${page}` : ""}`,
    description: `Stories tagged “${data.tag.name}” on ${BRAND.name}.`,
    alternates: { canonical: `${SITE_URL}${pageHref(`/tag/${slug}`, page)}` },
    robots: data.total < MIN_TAG_STORIES ? { index: false, follow: true } : undefined, // thin topic pages stay out of Google
  };
}

export async function TagView({ slug, page }: { slug: string; page: number }) {
  const data = await getTagPage(slug, page);
  if (!data || data.total === 0 || (page > 1 && page > data.pages)) notFound();
  return (
    <>
      <header className="mb-6 border-b-2 border-tp-brand pb-3"><p className="text-sm font-semibold uppercase tracking-wide text-tp-green">Topic</p><h1 className="text-3xl font-extrabold">{data.tag.name}</h1></header>
      <Listing articles={data.articles} page={page} pages={data.pages} base={`/tag/${slug}`} />
    </>
  );
}
