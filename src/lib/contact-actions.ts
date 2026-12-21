"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { sendEmail, emailLayout, escapeHtml } from "@/lib/email";
import { getCompany } from "@/lib/settings";
import type { FormState } from "@/lib/auth/actions";

const schema = z.object({
  topic: z.enum(["GENERAL", "BUSINESS", "ADVERTISING", "EDITORIAL"]),
  name: z.string().trim().min(2).max(80),
  email: z.email().max(254),
  subject: z.string().trim().min(3).max(120),
  message: z.string().trim().min(10).max(4000),
  website: z.string().max(0).optional(), // honeypot: real users leave this empty
});

export async function contactAction(_: FormState, form: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(form));
  // A filled honeypot gets a fake success so bots learn nothing.
  if (String(form.get("website") ?? "") !== "") return { message: "Thank you. Your message has been sent." };
  if (!parsed.success) return { error: "Please complete every field with a valid email and a message of at least 10 characters." };
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await rateLimit("contact", ip, 5, 3600)).ok) return { error: "Too many messages. Please try again later." };

  const d = parsed.data;
  await db.contactMessage.create({ data: { topic: d.topic, name: d.name, email: d.email.toLowerCase(), subject: d.subject, message: d.message } });

  const company = await getCompany();
  if (company.email) {
    // Forwarding is best-effort: the message is already safely stored.
    await sendEmail(company.email, `[ToriPulse ${d.topic}] ${d.subject.replace(/[\r\n]+/g, " ")}`,
      emailLayout("New contact message", `<p><strong>From:</strong> ${escapeHtml(d.name)} &lt;${escapeHtml(d.email)}&gt;<br><strong>Topic:</strong> ${d.topic}</p><p style="white-space:pre-wrap">${escapeHtml(d.message)}</p>`)).catch((e) => console.error("[contact] forward failed", e));
  }
  return { message: "Thank you. Your message has been sent." };
}
