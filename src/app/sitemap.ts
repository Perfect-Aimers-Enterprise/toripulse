import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { SITE_URL, articlePath } from "@/lib/site";
import { PAGES } from "@/lib/content/legal";
import { getSitemapTaxonomy } from "@/lib/content/queries";

export const dynamic = "force-dynamic";

// Up to 5,000 most recent stories per sitemap. Split with generateSitemaps() if the archive outgrows this.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [cats, articles, tax] = await Promise.all([
    db.category.findMany({ where: { isActive: true }, select: { slug: true } }),
    db.article.findMany({ where: { status: { in: ["PUBLISHED", "SCHEDULED"] }, publishedAt: { lte: new Date() }, category: { isActive: true } }, orderBy: { publishedAt: "desc" }, take: 5000, select: { slug: true, updatedAt: true } }),
    getSitemapTaxonomy(),
  ]);
  return [
    { url: SITE_URL, changeFrequency: "hourly", priority: 1 },
    ...cats.map((c) => ({ url: `${SITE_URL}/category/${c.slug}`, changeFrequency: "hourly" as const, priority: 0.8 })),
    ...tax.tags.map((t) => ({ url: `${SITE_URL}/tag/${t}`, changeFrequency: "daily" as const, priority: 0.4 })),
    ...tax.authors.map((a) => ({ url: `${SITE_URL}/author/${a}`, changeFrequency: "weekly" as const, priority: 0.4 })),
    ...articles.map((a) => ({ url: `${SITE_URL}${articlePath(a.slug)}`, lastModified: a.updatedAt, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...Object.keys(PAGES).map((p) => ({ url: `${SITE_URL}/${p}`, changeFrequency: "yearly" as const, priority: 0.3 })),
    { url: `${SITE_URL}/contact`, priority: 0.3 }, { url: `${SITE_URL}/advertise`, priority: 0.4 },
  ];
}
