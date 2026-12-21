"use server";

import { z } from "zod";
import type { CampaignStatus } from "@prisma/client";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSessionUser, requirePermission } from "@/lib/auth/session";
import { logAudit } from "@/lib/admin/audit";
import { plainText } from "@/lib/content/sanitize";
import { sendEmail } from "@/lib/email";
import { emailSafeHtml, renderCampaign, processCampaigns } from "@/lib/newsletter/service";

export type CampaignResult = { ok: true; id: string; message: string } | { ok: false; error: string };
const fail = (error: string): CampaignResult => ({ ok: false, error });

const input = z.object({
  id: z.string().optional(),
  intent: z.enum(["save", "test", "send", "schedule"]),
  subject: z.string().trim().min(3, "Subject needs at least 3 characters.").max(150),
  segment: z.string().trim().max(80).nullable().optional(),
  contentHtml: z.string().max(400_000),
  contentJson: z.unknown().optional(),
  scheduledFor: z.string().optional(),
});

export async function saveCampaignAction(raw: unknown): Promise<CampaignResult> {
  const actor = await getSessionUser();
  if (!actor || !(actor.isOwner || actor.permissions.has("newsletter.manage"))) return fail("You don't have permission to do that.");
  const parsed = input.safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid campaign.");
  const d = parsed.data;

  const existing = d.id ? await db.newsletterCampaign.findUnique({ where: { id: d.id } }) : null;
  if (d.id && !existing) return fail("Campaign not found.");
  if (existing && !["DRAFT", "SCHEDULED"].includes(existing.status)) return fail("This campaign has already been sent or is sending and can't be edited.");

  const segment = d.segment || null;
  if (segment && !(await db.category.findFirst({ where: { slug: segment, isActive: true } }))) return fail("Unknown topic.");
  const contentHtml = emailSafeHtml(d.contentHtml);
  if (d.intent !== "save" && plainText(contentHtml).length < 20) return fail("Write the newsletter content first.");

  let status: CampaignStatus = existing?.status === "SCHEDULED" ? "SCHEDULED" : "DRAFT";
  let scheduledFor: Date | null = null;
  if (d.intent === "schedule") {
    const when = d.scheduledFor ? new Date(d.scheduledFor) : null;
    if (!when || Number.isNaN(when.getTime()) || when.getTime() < Date.now() + 60_000) return fail("Choose a time at least a minute in the future.");
    status = "SCHEDULED"; scheduledFor = when;
  } else if (d.intent === "send") status = "SENDING";
  else if (d.intent === "save" && existing?.status === "SCHEDULED") scheduledFor = existing.scheduledFor;

  const data = { subject: d.subject, contentHtml, segment, status, scheduledFor };
  const saved = existing
    ? await db.newsletterCampaign.update({ where: { id: existing.id }, data })
    : await db.newsletterCampaign.create({ data: { ...data, createdById: actor.id } });

  if (d.intent === "test") {
    await sendEmail(actor.email, `[TEST] ${d.subject}`, renderCampaign(d.subject, contentHtml, "test-preview-token")).catch(() => null);
    return { ok: true, id: saved.id, message: `Test sent to ${actor.email}.` };
  }
  if (d.intent === "send") {
    await logAudit(actor.id, "newsletter.send", "NewsletterCampaign", saved.id, { segment });
    after(() => processCampaigns(50_000)); // respond immediately; cron continues large sends
    revalidatePath("/admin/newsletter");
    return { ok: true, id: saved.id, message: "Sending started. Track progress on the Newsletter page." };
  }
  await logAudit(actor.id, `newsletter.campaign_${d.intent}`, "NewsletterCampaign", saved.id);
  revalidatePath("/admin/newsletter");
  return { ok: true, id: saved.id, message: d.intent === "schedule" ? "Campaign scheduled." : "Draft saved." };
}

export async function deleteCampaignAction(form: FormData) {
  const actor = await requirePermission("newsletter.manage");
  const id = String(form.get("id"));
  const res = await db.newsletterCampaign.deleteMany({ where: { id, status: { in: ["DRAFT", "SCHEDULED", "FAILED"] } } });
  if (res.count) await logAudit(actor.id, "newsletter.campaign_delete", "NewsletterCampaign", id);
  revalidatePath("/admin/newsletter");
  redirect(`/admin/newsletter?${res.count ? "ok=Campaign deleted." : "error=Sent campaigns are kept for reporting."}`);
}

const popupSchema = z.object({
  delaySeconds: z.coerce.number().int().min(5).max(300),
  heading: z.string().trim().min(3).max(100),
  message: z.string().trim().min(10).max(300),
});

export async function savePopupSettingsAction(form: FormData) {
  const actor = await requirePermission("newsletter.manage");
  const p = popupSchema.safeParse(Object.fromEntries(form));
  if (!p.success) redirect("/admin/newsletter?error=Check the popup settings.");
  const value = { ...p.data!, enabled: form.get("enabled") === "on" };
  await db.siteSettings.upsert({ where: { key: "newsletterPopup" }, update: { value, updatedById: actor.id }, create: { key: "newsletterPopup", value, updatedById: actor.id } });
  await logAudit(actor.id, "newsletter.popup_update", "SiteSettings", "newsletterPopup");
  revalidatePath("/", "layout");
  redirect("/admin/newsletter?ok=Popup settings saved.");
}

/** Big lists can outlast one request. This resumes sending right away instead of waiting for the daily job. */
export async function continueSendingAction() {
  const actor = await requirePermission("newsletter.manage");
  after(() => processCampaigns(55_000));
  await logAudit(actor.id, "newsletter.continue_sending", "NewsletterCampaign");
  redirect("/admin/newsletter?ok=Sending resumed in the background. Refresh in a minute to see progress.");
}
