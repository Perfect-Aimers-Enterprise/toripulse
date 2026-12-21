import { AuthForm } from "@/components/auth/AuthForm";
import { resetPasswordAction } from "@/lib/auth/actions";

export const metadata = { title: "Choose a new password" };

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  if (!token) return <p>This reset link is invalid.</p>;
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Choose a new password</h1>
      <AuthForm action={resetPasswordAction} hidden={{ token }} submit="Update password"
        fields={[{ name: "password", label: "New password", type: "password", autoComplete: "new-password" }]} />
    </>
  );
}
