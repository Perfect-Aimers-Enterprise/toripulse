import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { deleteImages } from "@/lib/cloudinary";

import { extractPublicIds } from "@/lib/media-ids";
export { extractPublicIds };

/** Attaches uploaded images to the article that uses them (never steals another article's asset). */
export async function linkArticleMedia(tx: Prisma.TransactionClient, articleId: string, html: string, featuredImageId: string | null) {
  const ids = extractPublicIds(html);
  const or: Prisma.MediaAssetWhereInput[] = [];
  if (ids.length) or.push({ publicId: { in: ids } });
  if (featuredImageId) or.push({ id: featuredImageId });
  if (!or.length) return;
  await tx.mediaAsset.updateMany({ where: { articleId: null, OR: or }, data: { articleId } });
}

/**
 * Deletes an article and every image only it uses, from the database and from Cloudinary.
 * Images also referenced by another article (or another article's revision history) are kept.
 * If Cloudinary is unreachable the article is still deleted; the leftover assets become
 * orphans that the daily cleanup job retries.
 */
export async function deleteArticleWithMedia(articleId: string) {
  const article = await db.article.findUnique({
    where: { id: articleId },
    select: { contentHtml: true, featuredImageId: true, revisions: { select: { contentHtml: true } } },
  });
  if (!article) return { deleted: false, imagesRemoved: 0, imagesPending: 0 };

  const ids = new Set(extractPublicIds(article.contentHtml));
  for (const r of article.revisions) extractPublicIds(r.contentHtml).forEach((i) => ids.add(i));

  const or: Prisma.MediaAssetWhereInput[] = [{ articleId }];
  const unlinked: Prisma.MediaAssetWhereInput[] = [];
  if (ids.size) unlinked.push({ publicId: { in: [...ids] } });
  if (article.featuredImageId) unlinked.push({ id: article.featuredImageId });
  if (unlinked.length) or.push({ articleId: null, OR: unlinked });
  const candidates = await db.mediaAsset.findMany({ where: { OR: or } });

  const deletable = [];
  for (const a of candidates) {
    const usedElsewhere =
      (await db.article.count({ where: { id: { not: articleId }, OR: [{ featuredImageId: a.id }, { contentHtml: { contains: a.publicId } }] } })) +
      (await db.articleRevision.count({ where: { articleId: { not: articleId }, contentHtml: { contains: a.publicId } } }));
    if (!usedElsewhere) deletable.push(a);
  }

  await db.article.delete({ where: { id: articleId } });

  let removed = 0;
  try {
    const gone = new Set(await deleteImages(deletable.map((a) => a.publicId)));
    const goneRows = deletable.filter((a) => gone.has(a.publicId)).map((a) => a.id);
    await db.mediaAsset.deleteMany({ where: { id: { in: goneRows } } });
    removed = goneRows.length;
  } catch (e) {
    console.error("[media] Cloudinary deletion failed; cleanup job will retry", e);
  }
  return { deleted: true, imagesRemoved: removed, imagesPending: deletable.length - removed };
}

/** Deletes unattached uploads older than 24h (abandoned editor uploads, or leftovers from failed deletions). */
export async function purgeOrphanMedia(limit = 100) {
  const orphans = await db.mediaAsset.findMany({
    where: { articleId: null, featuredFor: { none: {} }, createdAt: { lt: new Date(Date.now() - 24 * 3600e3) } },
    take: limit,
  });
  const gone = new Set(await deleteImages(orphans.map((o) => o.publicId)));
  const rows = orphans.filter((o) => gone.has(o.publicId)).map((o) => o.id);
  await db.mediaAsset.deleteMany({ where: { id: { in: rows } } });
  return rows.length;
}
