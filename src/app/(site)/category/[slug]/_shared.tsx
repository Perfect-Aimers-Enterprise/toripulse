import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategoryPage } from "@/lib/content/queries";
import { Listing } from "@/components/site/Listing";
import { AdSlot } from "@/components/ads/AdSlot";
import { SITE_URL } from "@/lib/site";
import { pageHref } from "@/lib/pagination";
import { BRAND } from "@/lib/brand";

export async function categoryMetadata(slug: string, page: number): Promise<Metadata> {
  const data = await getCategoryPage(slug, page);
  if (!data) return { title: "Section not found", robots: { index: false } };
  return {
    title: (data.category.seoTitle || `${data.category.name} News`) + (page > 1 ? ` – Page ${page}` : ""),
    description: data.category.seoDescription || data.category.description || `Latest ${data.category.name} stories from ${BRAND.name}.`,
    alternates: { canonical: `${SITE_URL}${pageHref(`/category/${slug}`, page)}` },
  };
}

export async function CategoryView({ slug, page }: { slug: string; page: number }) {
  const data = await getCategoryPage(slug, page);
  if (!data || (page > 1 && page > data.pages)) notFound();
  return (
    <>
      <header className="mb-6 border-b-2 border-tp-brand pb-3"><h1 className="text-3xl font-extrabold">{data.category.name}</h1>{data.category.description && <p className="mt-1 text-tp-muted">{data.category.description}</p>}</header>
      <Listing articles={data.articles} page={page} pages={data.pages} base={`/category/${slug}`} empty="No stories in this section yet." before={<AdSlot code="CATEGORY_BANNER" className="mb-6" />} />
    </>
  );
}
