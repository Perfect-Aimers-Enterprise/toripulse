import { redirect } from "next/navigation";
import Link from "next/link";
import { finalizePayment } from "@/lib/payments/finalize";

export const dynamic = "force-dynamic";
export const metadata = { title: "Payment", robots: { index: false } };

/** Paystack sends the customer here after paying. We never trust the query string: we ask Paystack. */
export default async function Callback({ searchParams }: { searchParams: Promise<{ reference?: string; trxref?: string }> }) {
  const sp = await searchParams;
  const reference = sp.reference ?? sp.trxref;
  if (!reference || reference.length > 80) redirect("/advertise");
  let result;
  try { result = await finalizePayment(reference); } catch { result = { state: "pending" as const }; }
  if (result.bookingToken && (result.state === "success" || result.state === "already" || result.state === "pending")) redirect(`/advertise/manage/${result.bookingToken}?payment=${result.state}`);
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="mb-2 text-3xl font-extrabold">{result.state === "failed" ? "Payment wasn't completed" : "We couldn't find that payment"}</h1>
      <p className="mb-6 text-tp-muted">{result.state === "failed" ? "You haven't been charged for a completed booking. You can start again at any time." : "If you were charged, please contact us with your payment reference."}</p>
      <Link href="/advertise" className="rounded bg-tp-green px-5 py-2.5 font-semibold text-white">Back to advertising</Link>
    </div>
  );
}
