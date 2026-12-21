import { test } from "node:test";
import assert from "node:assert/strict";
import { refundOutcome, refundReferenceFor } from "../src/lib/payments/refund-status";

test("refund status mapping", () => {
  assert.equal(refundOutcome("processed"), "done");
  assert.equal(refundOutcome("failed"), "failed");
  assert.equal(refundOutcome("needs-attention"), "needs-attention");
  for (const s of ["pending", "processing", "something-new", "", null, undefined]) assert.equal(refundOutcome(s as string), "in-progress");
});
test("refund reference is deterministic, so a retry can never create a second refund", () => {
  assert.equal(refundReferenceFor("TP-ABC-123"), "RF-TP-ABC-123");
  assert.equal(refundReferenceFor("TP-ABC-123"), refundReferenceFor("TP-ABC-123"));
});
