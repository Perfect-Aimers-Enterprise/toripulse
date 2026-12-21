import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyWebhookSignature } from "@/lib/payments/paystack";
import { finalizePayment } from "@/lib/payments/finalize";
import { reconcileRefunds } from "@/lib/payments/refund";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const raw = await req.text(); // raw body: signatures are computed over the exact bytes
  if (!verifyWebhookSignature(raw, req.headers)) return new NextResponse("Invalid signature", { status: 401 });

  let event: { event?: string; data?: { id?: number; reference?: string } };
  try { event = JSON.parse(raw); } catch { return new NextResponse("Bad JSON", { status: 400 }); }
  // Refund events: ignore the payload's details and ask Paystack for the truth (idempotent, safe to repeat).
  if (event.event?.startsWith("refund.")) {
    try { await reconcileRefunds(); return NextResponse.json({ ok: true }); }
    catch (e) { console.error("[webhook] refund reconcile failed", e); return new NextResponse("Processing error", { status: 500 }); }
  }
  if (event.event !== "charge.success" || !event.data?.reference) return NextResponse.json({ ok: true, ignored: true });

  // Idempotency ledger: Paystack retries, and may deliver the same event more than once.
  const key = `${event.event}:${event.data.id ?? event.data.reference}`;
  try { await db.processedWebhookEvent.create({ data: { id: key } }); } catch { return NextResponse.json({ ok: true, duplicate: true }); }

  try {
    await finalizePayment(event.data.reference); // re-verifies with Paystack's API; never trusts this payload
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[webhook] finalize failed", e);
    await db.processedWebhookEvent.delete({ where: { id: key } }).catch(() => null); // let Paystack's retry reprocess it
    return new NextResponse("Processing error", { status: 500 });
  }
}
