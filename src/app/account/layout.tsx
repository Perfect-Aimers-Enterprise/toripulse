import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { logoutAction } from "@/lib/auth/actions";
import { db } from "@/lib/db";
import { Logo } from "@/components/brand/Logo";

export const metadata = { robots: { index: false, follow: false } };

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const unread = await db.notification.count({ where: { userId: user!.id, readAt: null } });
  const tabs = [["/account", "Profile"], ["/account/notifications", `Notifications${unread ? ` (${unread})` : ""}`], ["/account/liked", "Liked stories"], ["/account/settings", "Settings"]];
  return (
    <div className="min-h-screen bg-[#f4f6f5]">
      <header className="border-b border-tp-line bg-white"><div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3"><Link href="/" aria-label="ToriPulse home"><Logo height={36} className="h-9" /></Link>
        <div className="flex items-center gap-4 text-sm">{(user!.isOwner || user!.permissions.size > 0) && <Link href="/admin" className="font-medium text-tp-green">Admin</Link>}<form action={logoutAction}><button className="font-medium text-tp-green">Sign out</button></form></div></div></header>
      <div className="mx-auto max-w-4xl px-4 py-6">
        <h1 className="mb-1 text-2xl font-bold">Hello, {user!.fullName}</h1>
        <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-tp-line text-sm">{tabs.map(([h, l]) => <Link key={h} href={h} className="whitespace-nowrap px-3 py-2 font-medium hover:text-tp-green">{l}</Link>)}</nav>
        {children}
      </div>
    </div>
  );
}
