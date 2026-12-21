"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { logAudit } from "@/lib/admin/audit";
import { slugify } from "@/lib/content/slug";
import { deleteImages } from "@/lib/cloudinary";
import { revalidateSite } from "@/lib/revalidate";

function back(kind: "error" | "ok", msg: string): never {
  redirect(`/admin/authors?${kind}=${encodeURIComponent(msg)}`);
}

/** Staff and editorial identities share the /author/<slug> namespace, so a slug must be unique across both. */
async function uniqueAuthorSlug(base: string, exclude: { staffId?: string; identityId?: string } = {}) {
  const root = slugify(base) || "author";
  for (let i = 0; i < 50; i++) {
    const slug = i === 0 ? root : `${root}-${i + 1}`;
    const [s, e] = await Promise.all([db.companyStaff.findFirst({ where: { slug }, select: { id: true } }), db.editorialIdentity.findFirst({ where: { slug }, select: { id: true } })]);
    if ((!s || s.id === exclude.staffId) && (!e || e.id === exclude.identityId)) return slug;
  }
  return `${root}-${Date.now().toString(36)}`;
}

const profile = z.object({ name: z.string().trim().min(2, "Enter a name (2–80 characters).").max(80), bio: z.string().trim().max(400).optional() });

export async function updateStaffProfileAction(form: FormData) {
  const actor = await requirePermission("staff.manage");
  const id = String(form.get("id"));
  const p = profile.safeParse({ name: form.get("name"), bio: form.get("bio") });
  if (!p.success) back("error", p.error.issues[0]?.message ?? "Check the details.");
  const staff = await db.companyStaff.findUnique({ where: { id }, select: { slug: true } });
  if (!staff) back("error", "Staff profile not found.");
  const isPublic = form.get("isPublicProfile") === "on";
  const slug = staff!.slug ?? (isPublic ? await uniqueAuthorSlug(p.data!.name, { staffId: id }) : null); // slug never changes once set, so links stay valid
  await db.companyStaff.update({ where: { id }, data: { displayName: p.data!.name, publicBio: p.data!.bio || null, isPublicProfile: isPublic, isFeaturedAuthor: isPublic && form.get("isFeaturedAuthor") === "on", slug } });
  await logAudit(actor.id, "authors.staff_update", "CompanyStaff", id, { public: isPublic });
  revalidateSite();
  back("ok", isPublic ? "Saved. The public author page is live." : "Saved. This profile is private (no public page).");
}

export async function createIdentityAction(form: FormData) {
  const actor = await requirePermission("staff.manage");
  const p = profile.safeParse({ name: form.get("name"), bio: form.get("bio") });
  if (!p.success) back("error", p.error.issues[0]?.message ?? "Check the details.");
  const slug = await uniqueAuthorSlug(p.data!.name);
  const i = await db.editorialIdentity.create({ data: { name: p.data!.name, slug, bio: p.data!.bio || null } });
  await logAudit(actor.id, "authors.identity_create", "EditorialIdentity", i.id);
  revalidateSite();
  back("ok", `Editorial identity created. It now appears in the byline list when writing articles (page: /author/${slug}).`);
}

export async function updateIdentityAction(form: FormData) {
  const actor = await requirePermission("staff.manage");
  const id = String(form.get("id"));
  const p = profile.safeParse({ name: form.get("name"), bio: form.get("bio") });
  if (!p.success) back("error", p.error.issues[0]?.message ?? "Check the details.");
  await db.editorialIdentity.update({ where: { id }, data: { name: p.data!.name, bio: p.data!.bio || null, isActive: form.get("isActive") === "on", isFeatured: form.get("isFeatured") === "on" } });
  await logAudit(actor.id, "authors.identity_update", "EditorialIdentity", id);
  revalidateSite();
  back("ok", "Saved.");
}

export async function deleteIdentityAction(form: FormData) {
  const actor = await requirePermission("staff.manage");
  const id = String(form.get("id"));
  if (await db.article.count({ where: { editorialId: id } })) back("error", "This identity is the byline on published stories. Deactivate it instead.");
  const i = await db.editorialIdentity.findUnique({ where: { id }, select: { photoPublicId: true } });
  await db.editorialIdentity.delete({ where: { id } });
  if (i?.photoPublicId) await deleteImages([i.photoPublicId]).catch(() => []);
  await logAudit(actor.id, "authors.identity_delete", "EditorialIdentity", id);
  revalidateSite();
  back("ok", "Editorial identity deleted.");
}

export async function removeAuthorPhotoAction(form: FormData) {
  const actor = await requirePermission("staff.manage");
  const id = String(form.get("id"));
  const kind = form.get("kind") === "identity" ? "identity" : "staff";
  const row = kind === "identity" ? await db.editorialIdentity.findUnique({ where: { id }, select: { photoPublicId: true } }) : await db.companyStaff.findUnique({ where: { id }, select: { photoPublicId: true } });
  if (!row) back("error", "Profile not found.");
  if (row!.photoPublicId) await deleteImages([row!.photoPublicId]).catch(() => []);
  if (kind === "identity") await db.editorialIdentity.update({ where: { id }, data: { photoUrl: null, photoPublicId: null } });
  else await db.companyStaff.update({ where: { id }, data: { photoUrl: null, photoPublicId: null } });
  await logAudit(actor.id, "authors.photo_remove", kind === "identity" ? "EditorialIdentity" : "CompanyStaff", id);
  revalidateSite();
  back("ok", "Photo removed.");
}
