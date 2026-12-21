import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { logoutAction } from "@/lib/auth/actions";
import { ADMIN_NAV } from "@/lib/admin/nav";
import { Logo } from "@/components/brand/Logo";

export const metadata = { title: { default: "Admin", template: "%s | ToriPulse Admin" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  // Must hold at least one permission (or be Owner) to enter the admin area at all.
  if (!user.isOwner && user.permissions.size === 0) redirect("/account");
  const nav = ADMIN_NAV.filter((n) => !n.perm || user.isOwner || user.permissions.has(n.perm));

  return (
    <div className="min-h-screen bg-[#f4f6f5] md:flex">
      <aside className="bg-tp-ink text-white md:min-h-screen md:w-60 md:shrink-0">
        <div className="flex items-center justify-between px-5 py-4 md:block">
          <Link href="/admin" aria-label="ToriPulse admin home" className="flex items-center gap-3"><Logo variant="light" height={32} className="h-8" /><span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-tp-lime">Admin</span></Link>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:block md:space-y-1 md:overflow-visible">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="block whitespace-nowrap rounded px-3 py-2 text-sm text-gray-200 hover:bg-white/10">{n.label}</Link>
          ))}
        </nav>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between border-b border-tp-line bg-white px-5 py-3">
          <span className="text-sm text-tp-muted">{user.fullName}{user.isOwner && " · Owner"}</span>
          <form action={logoutAction}><button className="text-sm font-medium text-tp-green hover:underline">Sign out</button></form>
        </header>
        <main className="p-5 md:p-8">{children}</main>
      </div>
    </div>
  );
}
