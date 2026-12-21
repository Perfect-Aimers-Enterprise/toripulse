"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSessionUser, createSession, destroySession } from "@/lib/auth/session";
import { hashPassword, verifyPassword, passwordProblem } from "@/lib/auth/password";
import { rateLimit } from "@/lib/rate-limit";
import { CONSENT_TEXT, newToken, sendWelcome } from "@/lib/newsletter/service";
import { logAudit } from "@/lib/admin/audit";
import type { FormState } from "@/lib/auth/actions";

async function me() {
  const u = await getSessionUser();
  if (!u) redirect("/login");
  return u!;
}

export async function updateProfileAction(_: FormState, form: FormData): Promise<FormState> {
  const u = await me();
  const p = z.object({ fullName: z.string().trim().min(2, "Enter your name.").max(80), bio: z.string().trim().max(300).optional() }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Check your details." };
  await db.user.update({ where: { id: u.id }, data: { fullName: p.data.fullName, bio: p.data.bio || null } });
  revalidatePath("/account");
  return { message: "Profile saved." };
}

export async function changePasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const u = await me();
  if (!(await rateLimit("pw-change", u.id, 5, 3600)).ok) return { error: "Too many attempts. Try again later." };
  const user = await db.user.findUnique({ where: { id: u.id } });
  if (!user || !(await verifyPassword(String(form.get("current") ?? ""), user.passwordHash))) return { error: "Your current password is incorrect." };
  const next = String(form.get("next") ?? "");
  const problem = passwordProblem(next);
  if (problem) return { error: problem };
  await db.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(next), passwordChangedAt: new Date() } });
  await createSession(u.id); // keep this device signed in; all others are signed out
  return { message: "Password changed. You've been signed out of your other devices." };
}

export async function savePrefsAction(_: FormState, form: FormData): Promise<FormState> {
  const u = await me();
  const data = { inSiteNewArticles: form.get("inSiteNewArticles") === "on", announcements: form.get("announcements") === "on", commentReplies: form.get("commentReplies") === "on" };
  await db.notificationPreference.upsert({ where: { userId: u.id }, update: data, create: { userId: u.id, ...data } });
  return { message: "Notification preferences saved." };
}

/** Signed-in, email-verified readers can opt in or out of the newsletter directly: the toggle is their explicit consent. */
export async function setNewsletterAction(form: FormData) {
  const u = await me();
  const subscribe = form.get("subscribe") === "1";
  const email = u.email.toLowerCase();
  const existing = await db.newsletterSubscriber.findUnique({ where: { email } });
  if (subscribe) {
    const wasActive = existing?.status === "ACTIVE";
    const sub = existing
      ? await db.newsletterSubscriber.update({ where: { id: existing.id }, data: { status: "ACTIVE", userId: u.id, verifiedAt: existing.verifiedAt ?? new Date(), consentAt: new Date(), consentText: CONSENT_TEXT, unsubscribedAt: null, verifyTokenHash: null, verifyExpiresAt: null } })
      : await db.newsletterSubscriber.create({ data: { email, status: "ACTIVE", userId: u.id, source: "account", consentAt: new Date(), consentText: CONSENT_TEXT, verifiedAt: new Date(), unsubscribeToken: newToken() } });
    if (!wasActive) await sendWelcome(sub).catch(() => null);
  } else if (existing) {
    await db.newsletterSubscriber.update({ where: { id: existing.id }, data: { status: "UNSUBSCRIBED", unsubscribedAt: new Date() } });
  }
  revalidatePath("/account");
  redirect("/account?newsletter=" + (subscribe ? "on" : "off"));
}

export async function markNotificationsReadAction(form: FormData) {
  const u = await me();
  const id = String(form.get("id") ?? "");
  await db.notification.updateMany({ where: { userId: u.id, readAt: null, ...(id ? { id } : {}) }, data: { readAt: new Date() } });
  revalidatePath("/account/notifications");
  redirect("/account/notifications");
}

export async function deleteAccountAction(_: FormState, form: FormData): Promise<FormState> {
  const u = await me();
  const user = await db.user.findUnique({ where: { id: u.id }, include: { staffProfile: true } });
  if (!user) redirect("/");
  if (user!.isOwner || user!.staffProfile) return { error: "Staff and owner accounts can't be deleted here. Ask the Owner to remove your staff access first." };
  if (!(await rateLimit("acct-delete", u.id, 5, 3600)).ok) return { error: "Too many attempts. Try again later." };
  if (!(await verifyPassword(String(form.get("password") ?? ""), user!.passwordHash))) return { error: "Your password is incorrect." };
  // Erasure: remove the account, likes, notifications and the newsletter record. Past comments stay but become anonymous.
  await db.$transaction([
    db.newsletterSubscriber.deleteMany({ where: { OR: [{ userId: u.id }, { email: user!.email.toLowerCase() }] } }),
    db.user.delete({ where: { id: u.id } }),
  ]);
  await logAudit(null, "account.self_delete", "User", u.id);
  await destroySession();
  redirect("/?account=deleted");
}
