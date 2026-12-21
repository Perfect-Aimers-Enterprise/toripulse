import { db } from "@/lib/db";
import { SITE_URL, articlePath } from "@/lib/site";
import { BRAND } from "@/lib/brand";

export const dynamic = "force-dynamic";
const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);

/** Google News sitemap: only stories published in the last 48 hours, as the format requires. */
export async function GET() {
  const since = new Date(Date.now() - 48 * 3600e3);
  const items = await db.article.findMany({ where: { status: { in: ["PUBLISHED", "SCHEDULED"] }, publishedAt: { gte: since, lte: new Date() }, category: { isActive: true } }, orderBy: { publishedAt: "desc" }, take: 1000, select: { slug: true, title: true, publishedAt: true } });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${items.map((a) => `<url><loc>${esc(SITE_URL + articlePath(a.slug))}</loc><news:news><news:publication><news:name>${BRAND.name}</news:name><news:language>en</news:language></news:publication><news:publication_date>${a.publishedAt!.toISOString()}</news:publication_date><news:title>${esc(a.title)}</news:title></news:news></url>`).join("\n")}
</urlset>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
}
