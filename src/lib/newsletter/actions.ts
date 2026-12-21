"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { CONSENT_TEXT, newToken, hashToken, sendConfirmation, sendWelcome } from "@/lib/newsletter/service";
import type { FormState } from "@/lib/auth/actions";

const subscribeSchema = z.object({
  email: z.email().max(254).transform((e) => e.toLowerCase()),
  source: z.enum(["homepage", "footer", "popup", "article"]).default("footer"),
});

export async function subscribeAction(_: FormState, form: FormData): Promise<FormState> {
  if (String(form.get("website") ?? "") !== "") return { message: "Check your inbox to confirm your subscription." }; // honeypot
  const parsed = subscribeSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Please enter a valid email address." };
  const { email, source } = parsed.data;
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("nl-ip", ip, 10, 3600)).ok || !(await rateLimit("nl-email", email, 3, 3600)).ok)
    return { error: "Too many attempts. Please try again later." };

  const generic = { message: "Check your inbox to confirm your subscription." };
  const existing = await db.newsletterSubscriber.findUnique({ where: { email } });
  if (existing?.status === "ACTIVE") return generic; // same response: don't reveal who is subscribed

  const sub = existing
    ? await db.newsletterSubscriber.update({ where: { id: existing.id }, data: { status: "PENDING", consentAt: new Date(), consentText: CONSENT_TEXT, source, unsubscribedAt: null } })
    : await db.newsletterSubscriber.create({ data: { email, source, status: "PENDING", consentAt: new Date(), consentText: CONSENT_TEXT, unsubscribeToken: newToken() } });
  await sendConfirmation(sub);
  return generic;
}

/** Called from a button press (not a GET) so link scanners can't confirm on someone's behalf. */
export async function confirmSubscriptionAction(form: FormData) {
  const raw = String(form.get("token") ?? "");
  const sub = raw ? await db.newsletterSubscriber.findUnique({ where: { verifyTokenHash: hashToken(raw) } }) : null;
  if (!sub || !sub.verifyExpiresAt || sub.verifyExpiresAt < new Date() || sub.status === "UNSUBSCRIBED") redirect("/newsletter/verify?done=0");
  const user = await db.user.findUnique({ where: { email: sub!.email }, select: { id: true } });
  const linked = user ? await db.newsletterSubscriber.findFirst({ where: { userId: user.id } }) : null;
  await db.newsletterSubscriber.update({
    where: { id: sub!.id },
    data: { status: "ACTIVE", verifiedAt: new Date(), verifyTokenHash: null, verifyExpiresAt: null, ...(user && !linked ? { userId: user.id } : {}) },
  });
  await sendWelcome(sub!).catch((e) => console.error("[newsletter] welcome email failed", e));
  redirect("/newsletter/verify?done=1");
}

export async function unsubscribeAction(form: FormData) {
  const token = String(form.get("token") ?? "");
  const res = token ? await db.newsletterSubscriber.updateMany({ where: { unsubscribeToken: token, status: { not: "UNSUBSCRIBED" } }, data: { status: "UNSUBSCRIBED", unsubscribedAt: new Date() } }) : { count: 0 };
  const exists = token ? await db.newsletterSubscriber.count({ where: { unsubscribeToken: token } }) : 0;
  redirect(`/newsletter/unsubscribe?done=${res.count || exists ? 1 : 0}`);
}

export async function savePreferencesAction(form: FormData) {
  const token = String(form.get("token") ?? "");
  const sub = token ? await db.newsletterSubscriber.findUnique({ where: { unsubscribeToken: token } }) : null;
  if (!sub || sub.status !== "ACTIVE") redirect("/newsletter/preferences?done=0");
  const valid = new Set((await db.category.findMany({ where: { isActive: true }, select: { slug: true } })).map((c) => c.slug));
  const chosen = form.getAll("topic").map(String).filter((s) => valid.has(s));
  // Choosing every topic is the same as choosing none: "everything".
  await db.newsletterSubscriber.update({ where: { id: sub!.id }, data: { segments: chosen.length === valid.size ? [] : chosen } });
  redirect(`/newsletter/preferences?token=${encodeURIComponent(token)}&done=1`);
}
