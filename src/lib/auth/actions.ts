"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword, passwordProblem } from "@/lib/auth/password";
import { createSession, destroySession } from "@/lib/auth/session";
import { issueToken, consumeToken } from "@/lib/auth/tokens";
import { rateLimit } from "@/lib/rate-limit";
import { sendEmail, emailLayout, button } from "@/lib/email";
import { env } from "@/lib/env";

export type FormState = { error?: string; message?: string } | undefined;

const clientIp = async () => {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
};
const link = (path: string, token: string) => `${env().NEXT_PUBLIC_APP_URL}${path}?token=${encodeURIComponent(token)}`;

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: z.email().max(254).transform((e) => e.toLowerCase()),
  password: z.string().max(200),
});

export async function registerAction(_: FormState, form: FormData): Promise<FormState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Please enter your full name, a valid email and a password." };
  const { fullName, email, password } = parsed.data;
  const problem = passwordProblem(password);
  if (problem) return { error: problem };
  if (!(await rateLimit("register", await clientIp(), 5, 3600)).ok) return { error: "Too many attempts. Try again later." };

  const existing = await db.user.findUnique({ where: { email } });
  // Same response either way so the form cannot be used to discover registered emails.
  if (!existing) {
    const user = await db.user.create({ data: { email, fullName, passwordHash: await hashPassword(password) } });
    await db.notificationPreference.create({ data: { userId: user.id } });
    const token = await issueToken(user.id, "EMAIL_VERIFICATION");
    await sendEmail(email, "Verify your ToriPulse account",
      emailLayout("Confirm your email", `<p>Hi ${fullName.replace(/[<>&"]/g, "")}, welcome to ToriPulse.</p>${button(link("/verify-email", token), "Verify email")}<p>This link expires in 24 hours.</p>`));
  }
  return { message: "Check your inbox to verify your email and finish signing up." };
}

const loginSchema = z.object({ email: z.email().transform((e) => e.toLowerCase()), password: z.string().min(1).max(200) });
const MAX_FAILS = 5;
const LOCK_MIN = 15;

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Invalid email or password." };
  const { email, password } = parsed.data;
  const ip = await clientIp();
  if (!(await rateLimit("login-ip", ip, 20, 900)).ok || !(await rateLimit("login-email", email, 10, 900)).ok)
    return { error: "Too many attempts. Please wait and try again." };

  const generic = { error: "Invalid email or password." };
  const user = await db.user.findUnique({ where: { email } });
  if (!user) { await verifyPassword(password, "$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali"); return generic; }
  if (user.lockedUntil && user.lockedUntil > new Date()) return { error: "Account temporarily locked. Try again later." };

  if (!(await verifyPassword(password, user.passwordHash))) {
    const fails = user.failedLogins + 1;
    await db.user.update({ where: { id: user.id }, data: fails >= MAX_FAILS
      ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MIN * 60e3) } : { failedLogins: fails } });
    return generic;
  }
  if (user.status === "SUSPENDED") return { error: "This account has been suspended." };
  if (user.status !== "ACTIVE") return { error: "Please verify your email before signing in." };

  await db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } });
  await createSession(user.id);
  redirect(user.roleId ? "/admin" : "/account");
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

export async function verifyEmailAction(token: string) {
  const userId = await consumeToken(token, "EMAIL_VERIFICATION");
  if (!userId) return false;
  await db.user.update({ where: { id: userId }, data: { status: "ACTIVE", emailVerifiedAt: new Date() } });
  return true;
}

export async function forgotPasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({ email: z.email().transform((e) => e.toLowerCase()) }).safeParse(Object.fromEntries(form));
  const done = { message: "If that email is registered, a reset link is on its way." };
  if (!parsed.success) return done;
  if (!(await rateLimit("forgot", await clientIp(), 5, 3600)).ok) return { error: "Too many attempts. Try again later." };
  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (user && user.status !== "SUSPENDED") {
    const token = await issueToken(user.id, "PASSWORD_RESET");
    await sendEmail(user.email, "Reset your ToriPulse password",
      emailLayout("Reset your password", `<p>Use the button below to choose a new password. It expires in 1 hour. If you didn't ask for this, ignore this email.</p>${button(link("/reset-password", token), "Reset password")}`));
  }
  return done;
}

export async function resetPasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const token = String(form.get("token") ?? "");
  const password = String(form.get("password") ?? "");
  const problem = passwordProblem(password);
  if (problem) return { error: problem };
  const userId = (await consumeToken(token, "PASSWORD_RESET")) ?? (await consumeToken(token, "STAFF_INVITE"));
  if (!userId) return { error: "This reset link is invalid or has expired." };
  // Redeeming an emailed link also proves control of the mailbox, so activate invited accounts.
  await db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(password), failedLogins: 0, lockedUntil: null, emailVerifiedAt: new Date(), status: "ACTIVE", passwordChangedAt: new Date() } });
  redirect("/login?reset=1");
}
