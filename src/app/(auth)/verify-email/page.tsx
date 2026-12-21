import Link from "next/link";
import { verifyEmailAction } from "@/lib/auth/actions";

export const metadata = { title: "Verify email" };

// Verification happens on button press (POST), so link scanners that prefetch the URL can't consume the token.
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string; done?: string }> }) {
  const { token, done } = await searchParams;
  async function confirm(form: FormData) {
    "use server";
    const ok = await verifyEmailAction(String(form.get("token") ?? ""));
    const { redirect } = await import("next/navigation");
    redirect(ok ? "/verify-email?done=1" : "/verify-email?done=0");
  }
  if (done === "1") return <><h1 className="mb-2 text-2xl font-bold">Email verified</h1><Link className="text-tp-green" href="/login">Sign in</Link></>;
  if (done === "0" || !token) return <p>This verification link is invalid or has expired. Register again or request a new link.</p>;
  return (
    <form action={confirm}>
      <h1 className="mb-4 text-2xl font-bold">Confirm your email</h1>
      <input type="hidden" name="token" value={token} />
      <button className="rounded bg-tp-green px-5 py-2.5 font-semibold text-white">Verify my email</button>
    </form>
  );
}
