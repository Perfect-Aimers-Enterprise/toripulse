import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

const BASE = "https://api.paystack.co";

export class PaystackError extends Error {
  constructor(message: string, public status?: number) { super(message); }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new PaystackError("Paystack is not configured.");
  const res = await fetch(BASE + path, {
    ...init, cache: "no-store", signal: AbortSignal.timeout(20_000),
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const json = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (!res.ok || !json?.status || json.data === undefined) throw new PaystackError(json?.message ?? `Paystack error ${res.status}`, res.status);
  return json.data;
}

export const initializeTransaction = (p: { email: string; amountKobo: number; reference: string; callbackUrl: string; splitCode?: string | null; metadata: Record<string, string> }) =>
  call<{ authorization_url: string; access_code: string; reference: string }>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({ email: p.email, amount: p.amountKobo, currency: "NGN", reference: p.reference, callback_url: p.callbackUrl, metadata: p.metadata, ...(p.splitCode ? { split_code: p.splitCode } : {}) }),
  });

export type VerifyData = { id: number; status: string; reference: string; amount: number; currency: string; paid_at?: string; split?: unknown; [k: string]: unknown };
export const verifyTransaction = (reference: string) => call<VerifyData>(`/transaction/verify/${encodeURIComponent(reference)}`);

/** Saved percentage split. bearer_type all-proportional: fees are shared in proportion to each share. */
export const createSplit = (name: string, subaccounts: { subaccount: string; share: number }[]) =>
  call<{ split_code: string; id: number }>("/split", { method: "POST", body: JSON.stringify({ name, type: "percentage", currency: "NGN", subaccounts, bearer_type: "all-proportional" }) });

export const fetchSubaccount = (code: string) => call<{ subaccount_code: string; business_name: string; active?: boolean }>(`/subaccount/${encodeURIComponent(code)}`);

const hex = (s: string) => /^[0-9a-f]{128}$/.test(s);
const safeEq = (a: string, b: string) => hex(a) && hex(b) && timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));

/**
 * Defence in depth only: payments are always re-verified with Paystack's API before fulfilment.
 * Accepts the standard X-Paystack-Signature (HMAC-SHA512 of the raw body keyed with the secret key)
 * or, when PAYSTACK_WEBHOOK_SECRET (whsec_...) is set, the newer timestamped Paystack-Signature header.
 */
export function verifyWebhookSignature(raw: string, h: Headers, now = Date.now()): boolean {
  const sk = process.env.PAYSTACK_SECRET_KEY;
  const legacy = h.get("x-paystack-signature");
  if (sk && legacy && safeEq(createHmac("sha512", sk).update(raw).digest("hex"), legacy.toLowerCase())) return true;

  const whsec = process.env.PAYSTACK_WEBHOOK_SECRET;
  const modern = h.get("paystack-signature");
  if (whsec?.startsWith("whsec_") && modern) {
    const parts = modern.split(",").map((p) => p.trim().split("="));
    const t = Number(parts.find(([k]) => k === "t")?.[1]);
    if (!Number.isFinite(t) || Math.abs(now / 1000 - t) > 300) return false;
    const expected = createHmac("sha512", whsec).update(`${t}.${raw}`).digest("hex");
    return parts.filter(([k]) => k === "v1").some(([, v = ""]) => safeEq(expected, v.split(":").pop()!.toLowerCase()));
  }
  return false;
}

export type RefundData = { id: number; status: string; amount: number; reference?: string; expected_at?: string | null; refunded_at?: string | null; [k: string]: unknown };

/**
 * Full refund of a transaction. Our own refund reference makes this idempotent: if it already exists
 * Paystack answers 409 instead of creating a second refund.
 */
export const createRefund = (p: { transaction: string; reference: string; customerNote: string; merchantNote: string }) =>
  call<RefundData>("/refund", { method: "POST", body: JSON.stringify({ transaction: p.transaction, reference: p.reference, currency: "NGN", customer_note: p.customerNote, merchant_note: p.merchantNote }) });

export const fetchRefundsByReference = (reference: string) => call<RefundData[]>(`/refund?reference=${encodeURIComponent(reference)}`);
