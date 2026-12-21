"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";

export type LikeResult = { ok: true; liked: boolean; count: number } | { ok: false; error: string };

/** Registered readers only. Toggles the like and returns the true count from the database. */
export async function toggleLikeAction(articleId: string): Promise<LikeResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Sign in to like stories." };
  if (!(await rateLimit("like", user.id, 30, 60)).ok) return { ok: false, error: "Slow down a little." };
  const article = await db.article.findFirst({ where: { id: String(articleId).slice(0, 40), status: { in: ["PUBLISHED", "SCHEDULED"] }, publishedAt: { lte: new Date() } }, select: { id: true, slug: true } });
  if (!article) return { ok: false, error: "Story not found." };

  const key = { userId_articleId: { userId: user.id, articleId: article.id } };
  const had = await db.articleLike.findUnique({ where: key });
  if (had) await db.articleLike.deleteMany({ where: { userId: user.id, articleId: article.id } });
  else await db.articleLike.createMany({ data: [{ userId: user.id, articleId: article.id }], skipDuplicates: true });
  const count = await db.articleLike.count({ where: { articleId: article.id } });
  await db.article.update({ where: { id: article.id }, data: { likeCount: count } });
  revalidatePath("/account/liked");
  return { ok: true, liked: !had, count };
}
