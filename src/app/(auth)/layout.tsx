import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-10">
      <Link href="/" aria-label="ToriPulse home" className="mb-8 block"><Logo priority height={56} className="h-12" /></Link>
      {children}
    </main>
  );
}
