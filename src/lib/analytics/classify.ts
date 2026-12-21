// Pure helpers (no server-only / DB) so they can be unit-tested.

export type Source = "direct" | "search" | "social" | "email" | "referral" | "internal";

const SEARCH = /(^|\.)(google|bing|yahoo|duckduckgo|yandex|baidu|ecosia|brave|startpage)\./i;
const SOCIAL = /(^|\.)(facebook|fb|instagram|twitter|t|x|linkedin|tiktok|youtube|whatsapp|wa|telegram|t\.me|reddit|pinterest|threads)\.(com|co|me|net)$|^(t\.co|lnkd\.in|wa\.me|t\.me|l\.facebook\.com|l\.instagram\.com)$/i;

export function classifySource(opts: { referrerHost?: string | null; ownHost: string; utmSource?: string | null; utmMedium?: string | null; internal?: boolean }): { source: Source; detail: string | null } {
  if (opts.internal) return { source: "internal", detail: null };
  const utmS = opts.utmSource?.toLowerCase().slice(0, 60) || null;
  const utmM = opts.utmMedium?.toLowerCase() || "";
  if (utmS || utmM) {
    if (utmM === "email" || utmS === "newsletter") return { source: "email", detail: utmS };
    if (/^(cpc|ppc|paid)/.test(utmM)) return { source: "referral", detail: utmS };
    if (utmM === "social" || SOCIAL.test(`${utmS}.com`)) return { source: "social", detail: utmS };
    return { source: "referral", detail: utmS };
  }
  const host = opts.referrerHost?.toLowerCase().replace(/^www\./, "") || null;
  if (!host || host === opts.ownHost.replace(/^www\./, "")) return { source: "direct", detail: null };
  if (SEARCH.test(host)) return { source: "search", detail: host };
  if (SOCIAL.test(host)) return { source: "social", detail: host };
  return { source: "referral", detail: host.slice(0, 60) };
}

export function deviceFromUA(ua: string): "mobile" | "tablet" | "desktop" {
  if (/ipad|tablet|(android(?!.*mobile))/i.test(ua)) return "tablet";
  if (/mobi|iphone|ipod|android.*mobile|windows phone|opera mini/i.test(ua)) return "mobile";
  return "desktop";
}

const BLOCKED = /^\/(admin|api|account|_next)(\/|$)/;
/** Returns a clean path (no query/hash, max 200 chars) or null if it shouldn't be counted. */
export function normalizePath(raw: string): string | null {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//")) return null;
  const path = raw.split(/[?#]/)[0].replace(/\/{2,}/g, "/").slice(0, 200);
  if (BLOCKED.test(path) || /[\u0000-\u001f]/.test(path)) return null;
  return path.length > 1 ? path.replace(/\/$/, "") : path;
}
