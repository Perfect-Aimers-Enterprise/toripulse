import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
process.env.PAYSTACK_SECRET_KEY = "sk_test_abc123";
process.env.PAYSTACK_WEBHOOK_SECRET = "whsec_testsecret";
import { computeAllocations, validateShares } from "../src/lib/payments/split-math";
import { verifyWebhookSignature } from "../src/lib/payments/paystack";
import { overlaps, parseDateInput, addDays } from "../src/lib/ads/dates";

test("allocations always add up to the amount; remainder goes to first priority", () => {
  const a = computeAllocations(1_000_003, [{ id: "B", sharePercent: 30, priority: 2 }, { id: "A", sharePercent: 50, priority: 1 }, { id: "C", sharePercent: 20, priority: 3 }]);
  assert.equal(a.reduce((n, x) => n + x.amountKobo, 0), 1_000_003);
  assert.equal(a[0].subaccountId, "A"); assert.equal(a[0].amountKobo, 500_003);
});
test("share validation", () => {
  assert.equal(validateShares([{ sharePercent: 50 }, { sharePercent: 30 }, { sharePercent: 20 }]), null);
  assert.ok(validateShares([{ sharePercent: 50 }, { sharePercent: 30 }]));
  assert.ok(validateShares([{ sharePercent: 33.3 }, { sharePercent: 66.7 }]));
  assert.ok(validateShares([{ sharePercent: 0 }, { sharePercent: 100 }]));
  assert.equal(validateShares([]), null);
});
const raw = JSON.stringify({ event: "charge.success", data: { reference: "TP-1", amount: 500000 } });
const sk = (r: string) => createHmac("sha512", "sk_test_abc123").update(r).digest("hex");
test("webhook: genuine signature accepted; tampering/missing/garbage rejected", () => {
  assert.ok(verifyWebhookSignature(raw, new Headers({ "x-paystack-signature": sk(raw) })));
  assert.ok(!verifyWebhookSignature(raw.replace("500000", "1"), new Headers({ "x-paystack-signature": sk(raw) })));
  assert.ok(!verifyWebhookSignature(raw, new Headers()));
  assert.ok(!verifyWebhookSignature(raw, new Headers({ "x-paystack-signature": "abc" })));
  assert.ok(!verifyWebhookSignature(raw, new Headers({ "x-paystack-signature": "0".repeat(128) })));
});
test("webhook: timestamped signature (replay window and secret enforced)", () => {
  const t = Math.floor(Date.now() / 1000);
  const sig = (secret: string, ts: number) => createHmac("sha512", secret).update(`${ts}.${raw}`).digest("hex");
  assert.ok(verifyWebhookSignature(raw, new Headers({ "paystack-signature": `t=${t},v1=k:${sig("whsec_testsecret", t)}` })));
  assert.ok(!verifyWebhookSignature(raw, new Headers({ "paystack-signature": `t=${t - 4000},v1=k:${sig("whsec_testsecret", t - 4000)}` })));
  assert.ok(!verifyWebhookSignature(raw, new Headers({ "paystack-signature": `t=${t},v1=k:${sig("wrong", t)}` })));
});
test("booking date maths (end date exclusive)", () => {
  const d = (s: string) => parseDateInput(s)!;
  assert.ok(!overlaps(d("2027-01-01"), d("2027-01-08"), d("2027-01-08"), d("2027-01-15")));
  assert.ok(overlaps(d("2027-01-01"), d("2027-01-08"), d("2027-01-07"), d("2027-01-14")));
  assert.ok(overlaps(d("2027-01-01"), d("2027-02-01"), d("2027-01-10"), d("2027-01-12")));
  assert.equal(parseDateInput("2027-02-30"), null); assert.equal(parseDateInput("nope"), null);
  assert.equal(addDays(d("2027-01-01"), 7).toISOString().slice(0, 10), "2027-01-08");
});
