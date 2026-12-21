import Link from "next/link";
import { AuthForm } from "@/components/auth/AuthForm";
import { loginAction } from "@/lib/auth/actions";

export const metadata = { title: "Sign in" };

export default async function Page({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const { reset } = await searchParams;
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Sign in</h1>
      {reset && <p className="mb-4 text-sm text-tp-green-dark">Password updated. You can sign in now.</p>}
      <AuthForm action={loginAction} submit="Sign in" fields={[
        { name: "email", label: "Email", type: "email", autoComplete: "email" },
        { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
      ]} />
      <p className="mt-4 text-sm"><Link className="text-tp-green" href="/forgot-password">Forgot password?</Link> · <Link className="text-tp-green" href="/register">Create account</Link></p>
    </>
  );
}
