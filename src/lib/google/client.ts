import "server-only";
import { SignJWT, importPKCS8 } from "jose";

/**
 * Minimal Google API client using a service account (no heavy SDK).
 * Setup is in docs/GOOGLE-SETUP.md. NOTE: written against Google's documented REST APIs but
 * not exercised against a live account yet, so verify it in your environment.
 */
const cache = new Map<string, { token: string; exp: number }>();

export const googleConfigured = () => !!(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY);

async function accessToken(scope: string): Promise<string> {
  const hit = cache.get(scope);
  if (hit && hit.exp > Date.now() + 60_000) return hit.token;
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL!;
  const key = await importPKCS8(process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY!.replace(/\\n/g, "\n"), "RS256");
  const assertion = await new SignJWT({ scope }).setProtectedHeader({ alg: "RS256", typ: "JWT" }).setIssuer(email).setSubject(email).setAudience("https://oauth2.googleapis.com/token").setIssuedAt().setExpirationTime("55m").sign(key);
  const res = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }), signal: AbortSignal.timeout(15_000) });
  const j = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error_description?: string };
  if (!res.ok || !j.access_token) throw new Error(j.error_description ?? `Google auth failed (${res.status})`);
  cache.set(scope, { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 });
  return j.access_token;
}

async function post<T>(url: string, scope: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${await accessToken(scope)}`, "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(20_000) });
  const j = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } };
  if (!res.ok) throw new Error((j as { error?: { message?: string } }).error?.message ?? `Google API error (${res.status})`);
  return j;
}

export type Ga4Day = { date: string; users: number; sessions: number; views: number };
export async function ga4Daily(days: number): Promise<Ga4Day[] | null> {
  const id = process.env.GA4_PROPERTY_ID;
  if (!id || !googleConfigured()) return null;
  type R = { rows?: { dimensionValues: { value: string }[]; metricValues: { value: string }[] }[] };
  const r = await post<R>(`https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(id)}:runReport`, "https://www.googleapis.com/auth/analytics.readonly", {
    dateRanges: [{ startDate: `${days}daysAgo`, endDate: "today" }], dimensions: [{ name: "date" }],
    metrics: [{ name: "activeUsers" }, { name: "sessions" }, { name: "screenPageViews" }], orderBys: [{ dimension: { dimensionName: "date" } }],
  });
  return (r.rows ?? []).map((row) => { const d = row.dimensionValues[0].value; const [u, s, v] = row.metricValues.map((m) => Number(m.value)); return { date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`, users: u, sessions: s, views: v }; });
}

export type GscRow = { query: string; clicks: number; impressions: number; ctr: number; position: number };
export async function searchConsoleTopQueries(days: number): Promise<GscRow[] | null> {
  const site = process.env.GOOGLE_SEARCH_CONSOLE_SITE;
  if (!site || !googleConfigured()) return null;
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const end = new Date(Date.now() - 3 * 86400e3); // Search Console data lags by a few days
  const start = new Date(end.getTime() - (days - 1) * 86400e3);
  const r = await post<{ rows?: { keys: string[]; clicks: number; impressions: number; ctr: number; position: number }[] }>(
    `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`, "https://www.googleapis.com/auth/webmasters.readonly",
    { startDate: iso(start), endDate: iso(end), dimensions: ["query"], rowLimit: 10 });
  return (r.rows ?? []).map((x) => ({ query: x.keys[0], clicks: x.clicks, impressions: x.impressions, ctr: x.ctr, position: x.position }));
}
