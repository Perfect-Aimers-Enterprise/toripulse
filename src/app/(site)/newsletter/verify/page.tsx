import Link from "next/link";
import { confirmSubscriptionAction } from "@/lib/newsletter/actions";

export const metadata = { title: "Confirm subscription", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string; done?: string }> }) {
  const { token, done } = await searchParams;
  return (
    <div className="mx-auto max-w-md py-12 text-center">
      {done === "1" ? (<><h1 className="mb-2 text-3xl font-extrabold">You're subscribed</h1><p className="mb-6 text-tp-muted">Thanks for confirming. A welcome email is on its way.</p><Link href="/" className="rounded bg-tp-green px-5 py-2.5 font-semibold text-white">Read ToriPulse</Link></>)
      : done === "0" || !token ? (<><h1 className="mb-2 text-3xl font-extrabold">Link invalid or expired</h1><p className="text-tp-muted">Please subscribe again from the homepage to get a new confirmation link.</p></>)
      : (<form action={confirmSubscriptionAction}><h1 className="mb-4 text-3xl font-extrabold">Confirm your subscription</h1><input type="hidden" name="token" value={token} /><button className="rounded bg-tp-green px-6 py-3 font-semibold text-white">Yes, subscribe me</button></form>)}
    </div>
  );
}
