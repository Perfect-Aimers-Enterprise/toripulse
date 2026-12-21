import "server-only";
import nodemailer from "nodemailer";
import { BRAND } from "@/lib/brand";
import { env } from "@/lib/env";
import { LOGO } from "@/lib/brand-assets";

let transport: nodemailer.Transporter | null = null;
const getTransport = () =>
  (transport ??= nodemailer.createTransport({
    host: env().SMTP_HOST,
    port: env().SMTP_PORT,
    secure: env().SMTP_PORT === 465,
    auth: env().SMTP_USER ? { user: env().SMTP_USER, pass: env().SMTP_PASSWORD } : undefined,
  }));

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const siteBase = () => (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");

/** Branded layout shared by every transactional email. */
export function emailLayout(title: string, bodyHtml: string, footer = "") {
  return `<!doctype html><html><body style="margin:0;background:#f4f6f5;font-family:Arial,Helvetica,sans-serif;color:${BRAND.colors.charcoal}">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:6px;overflow:hidden">
<tr><td style="background:#ffffff;padding:22px 28px 16px;border-top:4px solid ${BRAND.colors.brand}"><a href="${siteBase()}" style="text-decoration:none"><img src="${siteBase()}${LOGO.emailPng}" alt="${BRAND.name}" width="190" style="display:block;border:0;height:auto;font-size:24px;font-weight:700;color:${BRAND.colors.greenDark}"></a></td></tr>
<tr><td style="padding:28px"><h1 style="font-size:20px;margin:0 0 16px">${escapeHtml(title)}</h1>${bodyHtml}</td></tr>
<tr><td style="padding:16px 28px;background:#f4f6f5;font-size:12px;color:#5b6168">${footer}<div>${BRAND.copyright()}</div></td></tr>
</table></td></tr></table></body></html>`;
}

export const button = (href: string, label: string) =>
  `<p style="margin:24px 0"><a href="${escapeHtml(href)}" style="background:${BRAND.colors.green};color:#fff;padding:12px 22px;border-radius:4px;text-decoration:none;font-weight:700">${escapeHtml(label)}</a></p>`;

/** Plain-text alternative derived from the HTML (improves deliverability and accessibility). */
function toText(html: string) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, "$2 ($1)")
    .replace(/<(br|\/p|\/h\d|\/li|\/tr)\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n").trim();
}

export async function sendEmail(to: string, subject: string, html: string, opts: { headers?: Record<string, string> } = {}) {
  const from = env().SMTP_FROM_EMAIL;
  if (!env().SMTP_HOST || !from) {
    if (process.env.NODE_ENV === "production") throw new Error("SMTP is not configured.");
    console.warn(`[email:dev] SMTP not configured. To: ${to} | ${subject}`);
    return;
  }
  await getTransport().sendMail({ from: `${BRAND.name} <${from}>`, to, subject, html, text: toText(html), headers: opts.headers });
}
