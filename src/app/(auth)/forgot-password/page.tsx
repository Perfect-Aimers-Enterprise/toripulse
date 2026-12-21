import { AuthForm } from "@/components/auth/AuthForm";
import { forgotPasswordAction } from "@/lib/auth/actions";

export const metadata = { title: "Forgot password" };

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Reset your password</h1>
      <AuthForm action={forgotPasswordAction} submit="Send reset link" fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }]} />
    </>
  );
}
