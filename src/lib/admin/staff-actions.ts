"use server";

import { z } from "zod";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission, type SessionUser } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { issueToken } from "@/lib/auth/tokens";
import { sendEmail, emailLayout, button } from "@/lib/email";
import { env } from "@/lib/env";
import { logAudit } from "@/lib/admin/audit";
import { revalidateSite } from "@/lib/revalidate";
import { deleteImages } from "@/lib/cloudinary";
import { PERMISSIONS, OWNER_ONLY, type PermissionKey } from "@/lib/permissions";

const back = (path: string, kind: "error" | "ok", msg: string): never =>
  redirect(`${path}?${kind}=${encodeURIComponent(msg)}`);

/** A non-owner may only hand out permissions they hold themselves, and never owner-only ones. */
function grantable(actor: SessionUser, keys: string[]) {
  return keys.every(
    (k) => k in PERMISSIONS && !OWNER_ONLY.includes(k as PermissionKey) && (actor.isOwner || actor.permissions.has(k)),
  );
}

async function assignableRole(actor: SessionUser, roleId: string) {
  const role = await db.role.findUnique({ where: { id: roleId }, include: { permissions: { include: { permission: true } } } });
  if (!role || role.key === "OWNER" || role.key === "CEO") return null; // owner/CEO are never assigned via this path
  if (!actor.isOwner && !role.permissions.every((rp) => actor.permissions.has(rp.permission.key))) return null;
  return role;
}

const createStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: z.email().transform((e) => e.toLowerCase()),
  jobTitle: z.string().trim().min(2).max(80),
  department: z.string().trim().max(80).optional(),
  roleId: z.string().min(1),
});

export async function createStaffAction(form: FormData) {
  const actor = await requirePermission("staff.manage");
  const parsed = createStaffSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) back("/admin/staff", "error", "Check the staff details and try again.");
  const d = parsed.data!;
  const role = await assignableRole(actor, d.roleId);
  if (!role) back("/admin/staff", "error", "You cannot assign that role.");
  if (await db.user.findUnique({ where: { email: d.email } })) back("/admin/staff", "error", "That email is already registered.");

  const user = await db.user.create({
    data: {
      email: d.email, fullName: d.fullName, roleId: role!.id, status: "PENDING_VERIFICATION",
      passwordHash: await hashPassword(randomBytes(32).toString("hex")), // unusable until the invite is redeemed
      staffProfile: { create: { jobTitle: d.jobTitle, department: d.department || null, displayName: d.fullName, appointedById: actor.id } },
      notificationPref: { create: {} },
    },
  });
  const token = await issueToken(user.id, "STAFF_INVITE");
  await sendEmail(d.email, "You've been added to the ToriPulse team",
    emailLayout("Set up your staff account",
      `<p>Hi ${d.fullName.replace(/[<>&"]/g, "")}, you've been added to ToriPulse as <strong>${role!.name}</strong>.</p>${button(`${env().NEXT_PUBLIC_APP_URL}/reset-password?token=${encodeURIComponent(token)}`, "Set your password")}<p>This link expires in 72 hours.</p>`));
  await logAudit(actor.id, "staff.create", "User", user.id, { roleKey: role!.key });
  revalidatePath("/admin/staff"); revalidateSite();
  back("/admin/staff", "ok", `Invitation sent to ${d.email}.`);
}

export async function changeStaffRoleAction(form: FormData) {
  const actor = await requirePermission("staff.manage");
  const userId = String(form.get("userId"));
  const target = await db.user.findUnique({ where: { id: userId }, include: { role: true } });
  if (!target || target.isOwner || target.id === actor.id || target.role?.key === "CEO") back("/admin/staff", "error", "That account's role cannot be changed here.");
  const role = await assignableRole(actor, String(form.get("roleId")));
  if (!role) back("/admin/staff", "error", "You cannot assign that role.");
  await db.user.update({ where: { id: userId }, data: { roleId: role!.id } });
  await logAudit(actor.id, "staff.role_change", "User", userId, { from: target!.role?.key ?? null, to: role!.key });
  revalidatePath("/admin/staff"); revalidateSite();
  back("/admin/staff", "ok", "Role updated.");
}

export async function setStaffSuspendedAction(form: FormData) {
  const actor = await requirePermission("staff.manage");
  const userId = String(form.get("userId"));
  const suspend = form.get("suspend") === "1";
  const target = await db.user.findUnique({ where: { id: userId }, include: { staffProfile: true } });
  if (!target?.staffProfile || target.isOwner || target.id === actor.id) back("/admin/staff", "error", "That account cannot be suspended.");
  await db.companyStaff.update({ where: { userId }, data: { suspendedAt: suspend ? new Date() : null } });
  await logAudit(actor.id, suspend ? "staff.suspend" : "staff.reinstate", "User", userId);
  revalidatePath("/admin/staff"); revalidateSite();
  back("/admin/staff", "ok", suspend ? "Staff member suspended." : "Staff member reinstated.");
}

export async function removeStaffAction(form: FormData) {
  const actor = await requirePermission("staff.manage");
  const userId = String(form.get("userId"));
  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target || target.isOwner || target.id === actor.id) back("/admin/staff", "error", "That account cannot be removed.");
  // Removal revokes staff access but keeps the account as an ordinary reader, preserving comments and likes.
  const prof = await db.companyStaff.findUnique({ where: { userId }, select: { photoPublicId: true } });
  if (prof?.photoPublicId) await deleteImages([prof.photoPublicId]).catch(() => []);
  await db.$transaction([
    db.user.update({ where: { id: userId }, data: { roleId: null } }),
    db.companyStaff.deleteMany({ where: { userId } }),
  ]);
  await logAudit(actor.id, "staff.remove", "User", userId);
  revalidatePath("/admin/staff"); revalidateSite();
  back("/admin/staff", "ok", "Staff access removed.");
}

/** Owner-only. Exactly one CEO at a time; the previous CEO's executive role is revoked. */
export async function appointCeoAction(form: FormData) {
  const actor = await requirePermission("ceo.appoint");
  if (!actor.isOwner) back("/admin/staff", "error", "Only the Owner can appoint the CEO.");
  const userId = String(form.get("userId"));
  const ceoRole = await db.role.findUnique({ where: { key: "CEO" } });
  const target = await db.user.findUnique({ where: { id: userId }, include: { staffProfile: true } });
  if (!ceoRole || !target?.staffProfile || target.isOwner || target.status !== "ACTIVE") back("/admin/staff", "error", "Choose an active staff member.");
  const previous = await db.user.findMany({ where: { role: { key: "CEO" }, id: { not: userId } }, select: { id: true } });
  await db.$transaction([
    db.user.updateMany({ where: { id: { in: previous.map((p) => p.id) } }, data: { roleId: null } }),
    db.companyStaff.updateMany({ where: { isCeo: true }, data: { isCeo: false } }),
    db.user.update({ where: { id: userId }, data: { roleId: ceoRole!.id } }),
    db.companyStaff.update({ where: { userId }, data: { isCeo: true, jobTitle: "Chief Executive Officer" } }),
  ]);
  await logAudit(actor.id, "ceo.appoint", "User", userId, { previous: previous.map((p) => p.id) });
  revalidatePath("/admin/staff"); revalidateSite();
  back("/admin/staff", "ok", "CEO appointed.");
}

export async function removeCeoAction() {
  const actor = await requirePermission("ceo.appoint");
  if (!actor.isOwner) back("/admin/staff", "error", "Only the Owner can remove the CEO.");
  const ceos = await db.user.findMany({ where: { role: { key: "CEO" } }, select: { id: true } });
  await db.$transaction([
    db.user.updateMany({ where: { id: { in: ceos.map((c) => c.id) } }, data: { roleId: null } }),
    db.companyStaff.updateMany({ where: { isCeo: true }, data: { isCeo: false } }),
  ]);
  await logAudit(actor.id, "ceo.remove", "User", undefined, { ids: ceos.map((c) => c.id) });
  revalidatePath("/admin/staff"); revalidateSite();
  back("/admin/staff", "ok", "CEO removed.");
}

const roleSchema = z.object({ name: z.string().trim().min(2).max(60), description: z.string().trim().max(200).optional() });

export async function createRoleAction(form: FormData) {
  const actor = await requirePermission("roles.manage");
  const parsed = roleSchema.safeParse(Object.fromEntries(form));
  const perms = form.getAll("perm").map(String);
  if (!parsed.success || !grantable(actor, perms)) back("/admin/roles", "error", "Invalid role or permissions you cannot grant.");
  const key = `CUSTOM_${parsed.data!.name.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}_${randomBytes(2).toString("hex").toUpperCase()}`;
  const permRows = await db.permission.findMany({ where: { key: { in: perms } } });
  const role = await db.role.create({
    data: { key, name: parsed.data!.name, description: parsed.data!.description || null, permissions: { create: permRows.map((p) => ({ permissionId: p.id })) } },
  });
  await logAudit(actor.id, "role.create", "Role", role.id, { permissions: perms });
  revalidatePath("/admin/roles");
  back("/admin/roles", "ok", "Role created.");
}

export async function updateRolePermissionsAction(form: FormData) {
  const actor = await requirePermission("roles.manage");
  const roleId = String(form.get("roleId"));
  const role = await db.role.findUnique({ where: { id: roleId } });
  if (!role || role.key === "OWNER") back("/admin/roles", "error", "The Owner role cannot be edited.");
  const perms = form.getAll("perm").map(String);
  if (!grantable(actor, perms)) back("/admin/roles", "error", "You cannot grant one or more of those permissions.");
  const permRows = await db.permission.findMany({ where: { key: { in: perms } } });
  await db.$transaction([
    db.rolePermission.deleteMany({ where: { roleId } }),
    db.rolePermission.createMany({ data: permRows.map((p) => ({ roleId, permissionId: p.id })) }),
  ]);
  await logAudit(actor.id, "role.update_permissions", "Role", roleId, { permissions: perms });
  revalidatePath("/admin/roles");
  back("/admin/roles", "ok", `Permissions updated for ${role!.name}.`);
}

export async function deleteRoleAction(form: FormData) {
  const actor = await requirePermission("roles.manage");
  const role = await db.role.findUnique({ where: { id: String(form.get("roleId")) }, include: { _count: { select: { users: true } } } });
  if (!role || role.isSystem) back("/admin/roles", "error", "System roles cannot be deleted.");
  if (role!._count.users > 0) back("/admin/roles", "error", "Reassign this role's staff before deleting it.");
  await db.role.delete({ where: { id: role!.id } });
  await logAudit(actor.id, "role.delete", "Role", role!.id);
  revalidatePath("/admin/roles");
  back("/admin/roles", "ok", "Role deleted.");
}
