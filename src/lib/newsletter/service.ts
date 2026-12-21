import "server-only";
import { randomBytes, createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { sendEmail, emailLayout, button } from "@/lib/email";
import { sanitizeArticleHtml } from "@/lib/content/sanitize";

const sha = (t: string) => createHash("sha256").update(t).digest("hex");
export const appUrl = () => env().NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
/** Unguessable (192-bit) token for unsubscribe/preferences links. */
export const newToken = () => randomBytes(24).toString("base64url");
export const hashToken = sha;

export const CONSENT_TEXT =
  "I agree to receive the ToriPulse newsletter by email and understand I can unsubscribe at any time. See our Privacy Policy.";

export const unsubscribeUrl = (token: string) => `${appUrl()}/newsletter/unsubscribe?token=${encodeURIComponent(token)}`;
export const preferencesUrl = (token: string) => `${appUrl()}/newsletter/preferences?token=${encodeURIComponent(token)}`;

const footerLinks = (token: string) =>
  `<div>You're receiving this because you subscribed to ToriPulse. <a href="${preferencesUrl(token)}">Choose topics</a> · <a href="${unsubscribeUrl(token)}">Unsubscribe</a></div>`;

const listHeaders = (token: string) => ({
  "List-Unsubscribe": `<${appUrl()}/api/newsletter/unsubscribe?token=${encodeURIComponent(token)}>`,
  "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
});

export async function sendConfirmation(sub: { id: string; email: string }) {
  const raw = randomBytes(32).toString("base64url");
  await db.newsletterSubscriber.update({ where: { id: sub.id }, data: { verifyTokenHash: sha(raw), verifyExpiresAt: new Date(Date.now() + 7 * 86400e3) } });
  const link = `${appUrl()}/newsletter/verify?token=${encodeURIComponent(raw)}`;
  await sendEmail(sub.email, "Confirm your ToriPulse subscription",
    emailLayout("One more step", `<p>Please confirm that you'd like to receive the ToriPulse newsletter.</p>${button(link, "Confirm subscription")}<p>This link expires in 7 days. If you didn't sign up, you can ignore this email and you won't be subscribed.</p>`));
}

export async function sendWelcome(sub: { email: string; unsubscribeToken: string }) {
  await sendEmail(sub.email, "Welcome to ToriPulse",
    emailLayout("Welcome to ToriPulse", `<p>You're subscribed. Expect the stories that matter, straight to your inbox.</p>${button(appUrl(), "Read ToriPulse")}<p>Want only certain topics? <a href="${preferencesUrl(sub.unsubscribeToken)}">Choose your topics</a>.</p>`, footerLinks(sub.unsubscribeToken)),
    { headers: listHeaders(sub.unsubscribeToken) });
}

/** Subscribers who chose no topics get everything; others get campaigns for their topics. */
export const recipientsWhere = (segment: string | null): Prisma.NewsletterSubscriberWhereInput => ({
  status: "ACTIVE",
  ...(segment ? { OR: [{ segments: { isEmpty: true } }, { segments: { has: segment } }] } : {}),
});

/** Campaign HTML is sanitised and stripped of embeds, which email clients don't support. */
export const emailSafeHtml = (html: string) => sanitizeArticleHtml(html).replace(/<iframe[\s\S]*?<\/iframe>/gi, "");

export function renderCampaign(subject: string, contentHtml: string, token: string) {
  return emailLayout(subject, `<div style="font-size:16px;line-height:1.6">${contentHtml}</div>`, footerLinks(token));
}

type Campaign = { id: string; subject: string; contentHtml: string; segment: string | null };

async function deliver(c: Campaign, s: { id: string; email: string; unsubscribeToken: string }) {
  // Claim first (unique campaign+subscriber) so overlapping runs can never email someone twice.
  try { await db.newsletterDelivery.create({ data: { campaignId: c.id, subscriberId: s.id, status: "PENDING" } }); } catch { return; }
  const key = { campaignId_subscriberId: { campaignId: c.id, subscriberId: s.id } };
  try {
    await sendEmail(s.email, c.subject, renderCampaign(c.subject, c.contentHtml, s.unsubscribeToken), { headers: listHeaders(s.unsubscribeToken) });
    await db.newsletterDelivery.update({ where: key, data: { status: "SENT", sentAt: new Date() } });
  } catch (e) {
    await db.newsletterDelivery.update({ where: key, data: { status: "FAILED", error: (e instanceof Error ? e.message : "error").slice(0, 200) } });
  }
}

/** Sends pending batches within a time budget. Safe to call repeatedly (cron + admin kick). */
export async function processCampaigns(budgetMs = 45_000) {
  const deadline = Date.now() + budgetMs;
  await db.newsletterCampaign.updateMany({ where: { status: "SCHEDULED", scheduledFor: { lte: new Date() } }, data: { status: "SENDING" } });
  const campaigns = await db.newsletterCampaign.findMany({ where: { status: "SENDING" }, orderBy: { createdAt: "asc" } });
  for (const c of campaigns) {
    while (Date.now() < deadline) {
      const batch = await db.newsletterSubscriber.findMany({
        where: { ...recipientsWhere(c.segment), deliveries: { none: { campaignId: c.id } } },
        take: 50, orderBy: { id: "asc" }, select: { id: true, email: true, unsubscribeToken: true },
      });
      if (batch.length === 0) { await db.newsletterCampaign.update({ where: { id: c.id }, data: { status: "SENT", sentAt: new Date() } }); break; }
      for (let i = 0; i < batch.length; i += 5) await Promise.all(batch.slice(i, i + 5).map((s) => deliver(c, s)));
    }
  }
}
