import Link from "next/link";
import { unsubscribeAction } from "@/lib/newsletter/actions";

export const metadata = { title: "Unsubscribe", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string; done?: string }> }) {
  const { token, done } = await searchParams;
  return (
    <div className="mx-auto max-w-md py-12 text-center">
      {done === "1" ? (<><h1 className="mb-2 text-3xl font-extrabold">You've been unsubscribed</h1><p className="mb-6 text-tp-muted">You won't receive the ToriPulse newsletter any more.</p><Link href="/" className="text-tp-green underline">Back to ToriPulse</Link></>)
      : done === "0" || !token ? <h1 className="text-2xl font-extrabold">This unsubscribe link isn't valid.</h1>
      : (<form action={unsubscribeAction}><h1 className="mb-4 text-3xl font-extrabold">Unsubscribe?</h1><p className="mb-5 text-tp-muted">You'll stop receiving the ToriPulse newsletter.</p><input type="hidden" name="token" value={token} /><button className="rounded bg-tp-ink px-6 py-3 font-semibold text-white">Unsubscribe</button></form>)}
    </div>
  );
}
