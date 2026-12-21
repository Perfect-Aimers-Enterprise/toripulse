// Pure: maps Paystack refund statuses (pending, processing, processed, failed, needs-attention) to what we do.
export type RefundOutcome = "in-progress" | "done" | "failed" | "needs-attention";

export function refundOutcome(status: string | null | undefined): RefundOutcome {
  switch ((status ?? "").toLowerCase()) {
    case "processed": return "done";
    case "failed": return "failed";
    case "needs-attention": case "needs_attention": return "needs-attention";
    default: return "in-progress"; // pending, processing, or anything new Paystack adds: keep waiting and keep checking
  }
}
export const refundReferenceFor = (paymentReference: string) => `RF-${paymentReference}`;
