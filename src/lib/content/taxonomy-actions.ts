"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { logAudit } from "@/lib/admin/audit";
import { slugify } from "@/lib/content/slug";
import { revalidateSite } from "@/lib/revalidate";

const back = (path: string, kind: "error" | "ok", msg: string): never => redirect(`${path}?${kind}=${encodeURIComponent(msg)}`);
const CAT = "/admin/categories";
const TAG = "/admin/tags";
const refresh = () => { revalidatePath(CAT); revalidateSite(); };

const catSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(300).optional(),
  seoTitle: z.string().trim().max(70).optional(),
  seoDescription: z.string().trim().max(170).optional(),
});

export async function createCategoryAction(form: FormData) {
  const actor = await requirePermission("category.manage");
  const p = catSchema.safeParse(Object.fromEntries(form));
  if (!p.success) back(CAT, "error", "Enter a category name (2-60 characters).");
  const slug = slugify(p.data!.name);
  if (!slug || (await db.category.findUnique({ where: { slug } }))) back(CAT, "error", "A category with that name already exists.");
  const max = await db.category.aggregate({ _max: { sortOrder: true } });
  const c = await db.category.create({ data: { name: p.data!.name, slug, description: p.data!.description || null, sortOrder: (max._max.sortOrder ?? 0) + 1 } });
  await logAudit(actor.id, "category.create", "Category", c.id);
  refresh(); back(CAT, "ok", "Category created.");
}

export async function updateCategoryAction(form: FormData) {
  const actor = await requirePermission("category.manage");
  const id = String(form.get("id"));
  const p = catSchema.safeParse(Object.fromEntries(form));
  if (!p.success) back(CAT, "error", "Check the category details.");
  // Slug is deliberately immutable once created so published URLs don't break.
  await db.category.update({ where: { id }, data: { name: p.data!.name, description: p.data!.description || null, seoTitle: p.data!.seoTitle || null, seoDescription: p.data!.seoDescription || null, isActive: form.get("isActive") === "on", showOnHome: form.get("showOnHome") === "on" } });
  await logAudit(actor.id, "category.update", "Category", id);
  refresh(); back(CAT, "ok", "Category saved.");
}

export async function moveCategoryAction(form: FormData) {
  const actor = await requirePermission("category.manage");
  const id = String(form.get("id"));
  const dir = form.get("dir") === "up" ? -1 : 1;
  const all = await db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true } });
  const i = all.findIndex((c) => c.id === id);
  const j = i + dir;
  if (i >= 0 && j >= 0 && j < all.length) {
    [all[i], all[j]] = [all[j], all[i]];
    // Rewrite dense ordering so ties and gaps can never make a move a no-op.
    await db.$transaction(all.map((c, idx) => db.category.update({ where: { id: c.id }, data: { sortOrder: idx } })));
    await logAudit(actor.id, "category.reorder", "Category", id);
  }
  refresh(); redirect(CAT);
}

export async function deleteCategoryAction(form: FormData) {
  const actor = await requirePermission("category.manage");
  const id = String(form.get("id"));
  if (await db.article.count({ where: { categoryId: id } })) back(CAT, "error", "This category has articles. Deactivate it instead, or move the articles first.");
  await db.category.delete({ where: { id } });
  await logAudit(actor.id, "category.delete", "Category", id);
  refresh(); back(CAT, "ok", "Category deleted.");
}

export async function createTagAction(form: FormData) {
  const actor = await requirePermission("tag.manage");
  const name = String(form.get("name") ?? "").trim();
  const slug = slugify(name);
  if (name.length < 2 || name.length > 40 || !slug) back(TAG, "error", "Enter a tag name (2-40 characters).");
  if (await db.tag.findUnique({ where: { slug } })) back(TAG, "error", "That tag already exists.");
  const t = await db.tag.create({ data: { name, slug } });
  await logAudit(actor.id, "tag.create", "Tag", t.id);
  revalidatePath(TAG); revalidateSite(); back(TAG, "ok", "Tag created.");
}

export async function renameTagAction(form: FormData) {
  const actor = await requirePermission("tag.manage");
  const id = String(form.get("id"));
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 40) back(TAG, "error", "Enter a tag name (2-40 characters).");
  await db.tag.update({ where: { id }, data: { name } }); // slug stays stable
  await logAudit(actor.id, "tag.rename", "Tag", id);
  revalidatePath(TAG); revalidateSite(); back(TAG, "ok", "Tag renamed.");
}

export async function deleteTagAction(form: FormData) {
  const actor = await requirePermission("tag.manage");
  const id = String(form.get("id"));
  await db.tag.delete({ where: { id } });
  await logAudit(actor.id, "tag.delete", "Tag", id);
  revalidatePath(TAG); revalidateSite(); back(TAG, "ok", "Tag deleted.");
}
