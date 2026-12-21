"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { logAudit } from "@/lib/admin/audit";

const url = z.union([z.literal(""), z.url().max(300)]);
const schema = z.object({
  legalName: z.string().trim().min(2).max(120),
  email: z.union([z.literal(""), z.email().max(254)]),
  phone: z.string().trim().max(40),
  address: z.string().trim().max(300),
  registrationNumber: z.string().trim().max(60),
  x: url, facebook: url, instagram: url, youtube: url, tiktok: url,
});

export async function saveCompanyAction(form: FormData) {
  const actor = await requirePermission("company.manage");
  const p = schema.safeParse(Object.fromEntries(form));
  if (!p.success) redirect(`/admin/settings?error=${encodeURIComponent("Check the details: emails and social links must be valid.")}`);
  const { x, facebook, instagram, youtube, tiktok, ...rest } = p.data!;
  const value = { ...rest, social: { x, facebook, instagram, youtube, tiktok } } satisfies Prisma.InputJsonValue;
  await db.siteSettings.upsert({ where: { key: "company" }, update: { value, updatedById: actor.id }, create: { key: "company", value, updatedById: actor.id } });
  await logAudit(actor.id, "settings.company_update", "SiteSettings", "company");
  revalidatePath("/", "layout");
  redirect(`/admin/settings?ok=${encodeURIComponent("Company details saved.")}`);
}

export async function markMessageHandledAction(form: FormData) {
  const actor = await requirePermission("company.manage");
  const id = String(form.get("id"));
  await db.contactMessage.update({ where: { id }, data: { handledAt: form.get("handled") === "1" ? new Date() : null } });
  await logAudit(actor.id, "contact.mark_handled", "ContactMessage", id);
  revalidatePath("/admin/messages");
  redirect("/admin/messages");
}
