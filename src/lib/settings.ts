import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { buildSafe } from "@/lib/build-safe";

export type Company = {
  legalName: string; email: string; phone: string; address: string; registrationNumber: string;
  social: { x: string; facebook: string; instagram: string; youtube: string; tiktok: string };
};

export const DEFAULT_COMPANY: Company = {
  legalName: "ToriPulse", email: "", phone: "", address: "", registrationNumber: "",
  social: { x: "", facebook: "", instagram: "", youtube: "", tiktok: "" },
};

/** Company details are editable in the admin; nothing personal is hardcoded. */
export const getCompany = cache(async (): Promise<Company> => {
  const row = await buildSafe(() => db.siteSettings.findUnique({ where: { key: "company" } }), null);
  const v = (row?.value ?? {}) as Partial<Company>;
  return { ...DEFAULT_COMPANY, ...v, social: { ...DEFAULT_COMPANY.social, ...(v.social ?? {}) } };
});

export type PopupSettings = { enabled: boolean; delaySeconds: number; heading: string; message: string };
export const DEFAULT_POPUP: PopupSettings = {
  enabled: true, delaySeconds: 25,
  heading: "Stories that move you, in your inbox",
  message: "Get the day's most important Nigerian news, stories and opinion from ToriPulse. Free, and you can unsubscribe any time.",
};
export const getPopupSettings = cache(async (): Promise<PopupSettings> => {
  const row = await buildSafe(() => db.siteSettings.findUnique({ where: { key: "newsletterPopup" } }), null);
  return { ...DEFAULT_POPUP, ...((row?.value ?? {}) as Partial<PopupSettings>) };
});
