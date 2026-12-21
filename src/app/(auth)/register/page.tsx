import Link from "next/link";
import { AuthForm } from "@/components/auth/AuthForm";
import { registerAction } from "@/lib/auth/actions";

export const metadata = { title: "Create account" };

export default function Page() {
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold">Create your account</h1>
      <p className="mb-4 text-sm text-tp-muted">Reader accounts can comment, like stories and get notifications. Publishing is handled by ToriPulse staff only.</p>
      <AuthForm action={registerAction} submit="Create account" fields={[
        { name: "fullName", label: "Full name", autoComplete: "name" },
        { name: "email", label: "Email", type: "email", autoComplete: "email" },
        { name: "password", label: "Password (10+ characters, upper, lower, number)", type: "password", autoComplete: "new-password" },
      ]} />
      <p className="mt-4 text-sm">Already registered? <Link className="text-tp-green" href="/login">Sign in</Link></p>
    </>
  );
}
