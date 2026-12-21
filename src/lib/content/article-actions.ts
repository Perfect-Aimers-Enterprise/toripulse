"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getSessionUser, requirePermission, type SessionUser } from "@/lib/auth/session";
import { logAudit } from "@/lib/admin/audit";
import { sanitizeArticleHtml, plainText } from "@/lib/content/sanitize";
import { slugify, uniqueArticleSlug } from "@/lib/content/slug";
import { parseByline } from "@/lib/content/byline";
import { revalidateEditorial } from "@/lib/revalidate";
import { linkArticleMedia, deleteArticleWithMedia } from "@/lib/media";
import { claimAndDispatch } from "@/lib/notifications/dispatch";

export type SaveResult = { ok: true; id: string; status: string; slug: string } | { ok: false; error: string };
const fail = (error: string): SaveResult => ({ ok: false, error });

const optUrl = z.union([z.literal(""), z.url().max(500)]).optional();

const input = z.object({
  id: z.string().optional(),
  intent: z.enum(["draft", "submit", "publish", "schedule"]),
  title: z.string().trim().min(5, "Title needs at least 5 characters.").max(180),
  slug: z.string().trim().max(100).optional(),
  excerpt: z.string().trim().min(20, "Summary needs at least 20 characters.").max(300),
  contentHtml: z.string().max(600_000),
  contentJson: z.unknown().optional(),
  categoryId: z.string().min(1, "Choose a category."),
  tags: z.array(z.string().trim().min(1).max(40)).max(15),
  byline: z.string().max(60).nullable().optional(),
  featuredImageId: z.string().nullable().optional(),
  isFeatured: z.boolean().default(false),
  isTrending: z.boolean().default(false),
  isEditorsPick: z.boolean().default(false),
  notifySubscribers: z.boolean().default(false),
  seoTitle: z.string().trim().max(70).optional(),
  seoDescription: z.string().trim().max(170).optional(),
  canonicalUrl: optUrl,
  ogImageUrl: optUrl,
  scheduledFor: z.string().optional(),
});

const LIVE = ["PUBLISHED", "SCHEDULED"];
const has = (u: SessionUser, k: string) => u.isOwner || u.permissions.has(k);

export async function saveArticleAction(raw: unknown): Promise<SaveResult> {
  const actor = await getSessionUser();
  if (!actor) return fail("Your session expired. Please sign in again.");
  const parsed = input.safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid article data.");
  const d = parsed.data;

  const existing = d.id ? await db.article.findUnique({ where: { id: d.id } }) : null;
  if (d.id && !existing) return fail("Article not found.");
  if (existing ? !has(actor, "article.edit") : !has(actor, "article.create")) return fail("You don't have permission to do that.");
  if (existing && LIVE.includes(existing.status) && !has(actor, "article.publish")) return fail("Only publishers can edit live or scheduled articles.");

  // ── Decide resulting status ──
  let status = existing?.status ?? "DRAFT";
  let publishedAt = existing?.publishedAt ?? null;
  let scheduledFor: Date | null = null;
  const isLive = !!existing && LIVE.includes(existing.status);

  if (d.intent === "publish" || d.intent === "schedule") {
    if (!has(actor, "article.publish")) return fail("You don't have permission to publish.");
    if (!d.featuredImageId) return fail("A featured image is required before publishing.");
    if (plainText(d.contentHtml).length < 200) return fail("Article body is too short to publish (minimum 200 characters).");
    if (d.intent === "publish") { status = "PUBLISHED"; publishedAt = existing?.status === "PUBLISHED" && existing.publishedAt ? existing.publishedAt : new Date(); }
    else {
      const when = d.scheduledFor ? new Date(d.scheduledFor) : null;
      if (!when || Number.isNaN(when.getTime()) || when.getTime() < Date.now() + 60_000) return fail("Choose a scheduled time at least a minute in the future.");
      status = "SCHEDULED"; publishedAt = when; scheduledFor = when; // visible by time: no cron needed
    }
  } else if (d.intent === "submit") {
    if (!(has(actor, "article.submit") || has(actor, "article.publish"))) return fail("You don't have permission to submit for review.");
    if (isLive) return fail("This article is already live.");
    status = "IN_REVIEW"; publishedAt = null;
  } else {
    if (isLive) { status = existing!.status; scheduledFor = existing!.scheduledFor; } else { status = "DRAFT"; publishedAt = null; }
  }

  const [category, media] = await Promise.all([
    db.category.findUnique({ where: { id: d.categoryId } }),
    d.featuredImageId ? db.mediaAsset.findUnique({ where: { id: d.featuredImageId } }) : null,
  ]);
  if (!category) return fail("Category not found.");
  if (d.featuredImageId && !media) return fail("Featured image not found. Upload it again.");

  const chosen = parseByline(d.byline);
  const staff = chosen?.kind === "staff" ? await db.companyStaff.findUnique({ where: { id: chosen.id } }) : chosen ? null : await db.companyStaff.findUnique({ where: { userId: actor.id } });
  const identity = chosen?.kind === "identity" ? await db.editorialIdentity.findFirst({ where: { id: chosen.id, isActive: true } }) : null;
  if (chosen && !(chosen.kind === "staff" ? staff : identity)) return fail("Byline not found.");

  const contentHtml = sanitizeArticleHtml(d.contentHtml);
  const canPromote = has(actor, "article.publish"); // homepage placement flags are a publisher decision
  const slug = await uniqueArticleSlug(d.slug || d.title, existing?.id);
  const tagNames = [...new Map(d.tags.map((t) => [slugify(t), t])).entries()].filter(([s]) => s);

  const data = {
    title: d.title, slug, excerpt: d.excerpt, contentHtml,
    contentJson: (d.contentJson ?? undefined) as Prisma.InputJsonValue | undefined,
    status, publishedAt, scheduledFor,
    categoryId: category.id, authorId: staff?.id ?? null, editorialId: identity?.id ?? null, featuredImageId: media?.id ?? null,
    isFeatured: canPromote ? d.isFeatured : (existing?.isFeatured ?? false),
    isTrending: canPromote ? d.isTrending : (existing?.isTrending ?? false),
    isEditorsPick: canPromote ? d.isEditorsPick : (existing?.isEditorsPick ?? false),
    notifySubscribers: canPromote ? d.notifySubscribers : (existing?.notifySubscribers ?? false),
    seoTitle: d.seoTitle || null, seoDescription: d.seoDescription || null,
    canonicalUrl: d.canonicalUrl || null, ogImageUrl: d.ogImageUrl || null,
  };

  const saved = await db.$transaction(async (tx) => {
    const article = existing
      ? await tx.article.update({ where: { id: existing.id }, data })
      : await tx.article.create({ data });
    await tx.articleTag.deleteMany({ where: { articleId: article.id } });
    for (const [tslug, name] of tagNames) {
      const tag = await tx.tag.upsert({ where: { slug: tslug }, update: {}, create: { slug: tslug, name } });
      await tx.articleTag.create({ data: { articleId: article.id, tagId: tag.id } });
    }
    await linkArticleMedia(tx, article.id, contentHtml, data.featuredImageId);
    const last = await tx.articleRevision.aggregate({ where: { articleId: article.id }, _max: { version: true } });
    await tx.articleRevision.create({
      data: { articleId: article.id, version: (last._max.version ?? 0) + 1, title: article.title, excerpt: article.excerpt, contentHtml, contentJson: data.contentJson, editedById: actor.id, note: d.intent },
    });
    return article;
  });

  await logAudit(actor.id, `article.${existing ? "update" : "create"}.${d.intent}`, "Article", saved.id, { status: saved.status });
  if (saved.status === "PUBLISHED" && !saved.notifiedAt) after(() => claimAndDispatch(saved.id)); // first publication only
  revalidatePath("/admin/articles");
  revalidateEditorial(saved.slug, existing && existing.slug !== saved.slug ? existing.slug : undefined);
  return { ok: true, id: saved.id, status: saved.status, slug: saved.slug };
}

const back = (path: string, kind: "error" | "ok", msg: string): never => redirect(`${path}?${kind}=${encodeURIComponent(msg)}`);

/** Reviewers send a submitted article back to draft. */
export async function requestChangesAction(form: FormData) {
  const actor = await requirePermission("article.review");
  const id = String(form.get("id"));
  const res = await db.article.updateMany({ where: { id, status: "IN_REVIEW" }, data: { status: "DRAFT" } });
  if (res.count) await logAudit(actor.id, "article.request_changes", "Article", id);
  revalidatePath("/admin/articles");
  back("/admin/articles", "ok", res.count ? "Article returned to draft." : "Article is not awaiting review.");
}

export async function unpublishArticleAction(form: FormData) {
  const actor = await requirePermission("article.publish");
  const id = String(form.get("id"));
  const a = await db.article.update({ where: { id }, data: { status: "DRAFT", scheduledFor: null, publishedAt: null } });
  await logAudit(actor.id, "article.unpublish", "Article", id);
  revalidatePath("/admin/articles"); revalidateEditorial(a.slug);
  back("/admin/articles", "ok", "Article moved back to draft.");
}

export async function deleteArticleAction(form: FormData) {
  const actor = await requirePermission("article.delete");
  const id = String(form.get("id"));
  const a = await db.article.findUnique({ where: { id }, select: { title: true, slug: true } });
  if (!a) back("/admin/articles", "error", "Article not found.");
  const r = await deleteArticleWithMedia(id);
  await logAudit(actor.id, "article.delete", "Article", id, { title: a!.title, imagesRemoved: r.imagesRemoved, imagesPending: r.imagesPending });
  revalidatePath("/admin/articles"); revalidateEditorial(a!.slug);
  back("/admin/articles", "ok", r.imagesPending
    ? `Article deleted. ${r.imagesRemoved} image(s) removed from Cloudinary; ${r.imagesPending} will be retried automatically.`
    : `Article deleted${r.imagesRemoved ? ` along with ${r.imagesRemoved} image${r.imagesRemoved === 1 ? "" : "s"} from Cloudinary` : ""}.`);
}

/** Restores a revision's text into the article (as a new revision). Live articles need publish rights. */
export async function restoreRevisionAction(form: FormData) {
  const actor = await requirePermission("article.edit");
  const articleId = String(form.get("articleId"));
  const rev = await db.articleRevision.findUnique({ where: { id: String(form.get("revisionId")) } });
  const art = await db.article.findUnique({ where: { id: articleId } });
  const path = `/admin/articles/${articleId}`;
  if (!rev || !art || rev.articleId !== art.id) back(path, "error", "Revision not found.");
  if (LIVE.includes(art!.status) && !has(actor, "article.publish")) back(path, "error", "Only publishers can change live articles.");
  const last = await db.articleRevision.aggregate({ where: { articleId }, _max: { version: true } });
  await db.$transaction([
    db.article.update({ where: { id: articleId }, data: { title: rev!.title, excerpt: rev!.excerpt, contentHtml: rev!.contentHtml, contentJson: (rev!.contentJson ?? undefined) as Prisma.InputJsonValue | undefined } }),
    db.articleRevision.create({ data: { articleId, version: (last._max.version ?? 0) + 1, title: rev!.title, excerpt: rev!.excerpt, contentHtml: rev!.contentHtml, contentJson: (rev!.contentJson ?? undefined) as Prisma.InputJsonValue | undefined, editedById: actor.id, note: `restored v${rev!.version}` } }),
  ]);
  await logAudit(actor.id, "article.restore_revision", "Article", articleId, { version: rev!.version });
  revalidateEditorial(art!.slug);
  back(path, "ok", `Restored version ${rev!.version}.`);
}
