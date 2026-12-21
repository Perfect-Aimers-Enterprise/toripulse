"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSessionUser, requirePermission } from "@/lib/auth/session";
import { rateLimit, hashIdentifier } from "@/lib/rate-limit";
import { logAudit } from "@/lib/admin/audit";
import { cleanCommentBody, spamVerdict } from "@/lib/comments/spam";
import type { FormState } from "@/lib/auth/actions";
import type { CommentStatus } from "@prisma/client";

const ipOf = async () => (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
const liveWhere = () => ({ status: { in: ["PUBLISHED", "SCHEDULED"] as ("PUBLISHED" | "SCHEDULED")[] }, publishedAt: { lte: new Date() } });

/** Keeps Article.commentCount equal to the number of approved comments, whatever changed. */
export async function syncCommentCount(articleId: string) {
  const n = await db.comment.count({ where: { articleId, status: "APPROVED" } });
  await db.article.update({ where: { id: articleId }, data: { commentCount: n } });
}

async function notifyParentAuthor(commentId: string) {
  const c = await db.comment.findUnique({ where: { id: commentId }, include: { parent: { include: { user: { include: { notificationPref: true } } } }, article: { select: { slug: true, title: true } }, user: { select: { fullName: true } } } });
  const parentUser = c?.parent?.user;
  if (!c || !parentUser || parentUser.id === c.userId || parentUser.status !== "ACTIVE" || parentUser.notificationPref?.commentReplies === false) return;
  await db.notification.create({ data: { userId: parentUser.id, type: "SYSTEM", title: `${c.user?.fullName ?? "Someone"} replied to your comment`, body: `On “${c.article.title}”`, href: `/news/${c.article.slug}#comment-${c.id}` } });
}

const submitSchema = z.object({ articleId: z.string().min(1).max(40), parentId: z.string().max(40).optional(), body: z.string().max(5000) });

export async function submitCommentAction(_: FormState, form: FormData): Promise<FormState> {
  if (String(form.get("website") ?? "") !== "") return { message: "Thanks! Your comment will appear once a moderator approves it." }; // honeypot
  const parsed = submitSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Something went wrong. Please try again." };
  const user = await getSessionUser();
  const ip = await ipOf();
  const who = user ? user.id : ip;

  const body = cleanCommentBody(parsed.data.body);
  const verdict = spamVerdict(body, !!user);
  if (!verdict.ok) return { error: verdict.reason };

  if (!(await rateLimit(user ? "c-user" : "c-anon", who, user ? 6 : 3, 600)).ok || !(await rateLimit("c-day", who, 40, 86400)).ok)
    return { error: "You're commenting too fast. Please wait a few minutes." };

  const article = await db.article.findFirst({ where: { id: parsed.data.articleId, ...liveWhere() }, select: { id: true, slug: true } });
  if (!article) return { error: "This story is no longer available for comments." };
  let parentId: string | null = null;
  if (parsed.data.parentId) {
    // Replies attach to top-level comments only (one level of nesting keeps threads readable).
    const parent = await db.comment.findFirst({ where: { id: parsed.data.parentId, articleId: article.id, status: "APPROVED", parentId: null }, select: { id: true } });
    if (!parent) return { error: "The comment you're replying to is no longer available." };
    parentId = parent.id;
  }
  const ipHash = hashIdentifier(ip);
  if (await db.comment.findFirst({ where: { articleId: article.id, body, createdAt: { gte: new Date(Date.now() - 86400e3) }, OR: [{ ipHash }, ...(user ? [{ userId: user.id }] : [])] }, select: { id: true } }))
    return { error: "You've already posted that comment." };

  // Anonymous comments are always moderated. Signed-in readers post immediately unless flagged for review.
  const status: CommentStatus = user && !verdict.needsReview ? "APPROVED" : "PENDING";
  const c = await db.comment.create({ data: { articleId: article.id, userId: user?.id ?? null, parentId, body, status, ipHash } });
  if (status === "APPROVED") { await syncCommentCount(article.id); await notifyParentAuthor(c.id).catch(() => null); revalidatePath(`/news/${article.slug}`); }
  return { message: status === "APPROVED" ? "Your comment has been posted." : "Thanks! Your comment will appear once a moderator approves it." };
}

const REASONS = ["SPAM", "ABUSE", "MISINFORMATION", "OTHER"] as const;

export async function reportCommentAction(_: FormState, form: FormData): Promise<FormState> {
  const p = z.object({ commentId: z.string().min(1).max(40), reason: z.enum(REASONS), note: z.string().trim().max(200).optional() }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Please choose a reason." };
  const user = await getSessionUser();
  const who = user?.id ?? (await ipOf());
  if (!(await rateLimit("report", `${who}:${p.data.commentId}`, 1, 86400)).ok) return { message: "Thanks, we already have your report." };
  if (!(await rateLimit("report-all", who, 20, 3600)).ok) return { error: "Too many reports. Please try again later." };
  const c = await db.comment.findFirst({ where: { id: p.data.commentId, status: "APPROVED" }, select: { id: true, articleId: true, reportCount: true } });
  if (!c) return { message: "Thanks, this comment is already being reviewed." };
  await db.commentReport.create({ data: { commentId: c.id, reporterId: user?.id ?? null, reason: `${p.data.reason}${p.data.note ? `: ${p.data.note}` : ""}` } });
  const updated = await db.comment.update({ where: { id: c.id }, data: { reportCount: { increment: 1 } } });
  // Several independent reports hide the comment until a moderator looks at it.
  if (updated.reportCount >= 3) { await db.comment.update({ where: { id: c.id }, data: { status: "PENDING" } }); await syncCommentCount(c.articleId); }
  return { message: "Thanks. A moderator will review this comment." };
}

// ───────── Moderation (staff) ─────────
const back = (kind: "error" | "ok", msg: string, tab = ""): never => redirect(`/admin/comments?${tab ? `tab=${tab}&` : ""}${kind}=${encodeURIComponent(msg)}`);

export async function setCommentStatusAction(form: FormData) {
  const actor = await requirePermission("comment.moderate");
  const id = String(form.get("id"));
  const status = z.enum(["APPROVED", "REJECTED", "SPAM", "PENDING"]).safeParse(form.get("status"));
  const tab = String(form.get("tab") ?? "");
  if (!status.success) back("error", "Invalid action.", tab);
  const c = await db.comment.findUnique({ where: { id }, select: { articleId: true, status: true, article: { select: { slug: true } } } });
  if (!c) back("error", "Comment not found.", tab);
  await db.comment.update({ where: { id }, data: { status: status.data!, ...(status.data === "APPROVED" ? { reportCount: 0 } : {}) } });
  if (status.data === "APPROVED") await db.commentReport.updateMany({ where: { commentId: id, resolvedAt: null }, data: { resolvedAt: new Date() } });
  await syncCommentCount(c!.articleId);
  if (status.data === "APPROVED" && c!.status !== "APPROVED") await notifyParentAuthor(id).catch(() => null);
  await logAudit(actor.id, `comment.${status.data!.toLowerCase()}`, "Comment", id);
  revalidatePath(`/news/${c!.article.slug}`); revalidatePath("/admin/comments");
  back("ok", `Comment ${status.data!.toLowerCase()}.`, tab);
}

export async function deleteCommentAction(form: FormData) {
  const actor = await requirePermission("comment.moderate");
  const id = String(form.get("id"));
  const tab = String(form.get("tab") ?? "");
  const c = await db.comment.findUnique({ where: { id }, select: { articleId: true, article: { select: { slug: true } } } });
  if (!c) back("error", "Comment not found.", tab);
  await db.comment.delete({ where: { id } }); // replies are deleted with it
  await syncCommentCount(c!.articleId);
  await logAudit(actor.id, "comment.delete", "Comment", id);
  revalidatePath(`/news/${c!.article.slug}`); revalidatePath("/admin/comments");
  back("ok", "Comment deleted.", tab);
}
