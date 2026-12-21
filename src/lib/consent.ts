export const CONSENT_COOKIE = "tp_consent";
export const CONSENT_VERSION = 1;
export type Consent = { v: number; analytics: boolean; advertising: boolean; ts: number };

export function parseConsent(raw: string | null | undefined): Consent | null {
  if (!raw) return null;
  try {
    const c = JSON.parse(decodeURIComponent(raw));
    if (c?.v !== CONSENT_VERSION || typeof c.analytics !== "boolean" || typeof c.advertising !== "boolean") return null;
    return c as Consent;
  } catch { return null; }
}
