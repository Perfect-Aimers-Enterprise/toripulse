"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { logAudit } from "@/lib/admin/audit";

/** Suspends or reinstates a reader account. Staff are managed under Staff; the Owner can never be suspended. */
export async function setReaderStatusAction(form: FormData) {
  const actor = await requirePermission("user.manage");
  const id = String(form.get("id"));
  const suspend = form.get("suspend") === "1";
  const target = await db.user.findUnique({ where: { id }, select: { isOwner: true, roleId: true, status: true, emailVerifiedAt: true } });
  if (!target || target.isOwner || target.roleId || id === actor.id) redirect("/admin/users?error=That account can't be changed here.");
  await db.user.update({ where: { id }, data: { status: suspend ? "SUSPENDED" : target!.emailVerifiedAt ? "ACTIVE" : "PENDING_VERIFICATION" } });
  await logAudit(actor.id, suspend ? "user.suspend" : "user.reinstate", "User", id);
  revalidatePath("/admin/users");
  redirect(`/admin/users?ok=${suspend ? "Reader suspended." : "Reader reinstated."}`);
}
