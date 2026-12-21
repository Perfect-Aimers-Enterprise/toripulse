"use client";
import Link from "next/link";
import { User } from "lucide-react";
import { useMe } from "./MeProvider";

export function AccountLinks({ variant }: { variant: "desktop" | "mobile" }) {
  const me = useMe();
  const href = me.signedIn ? "/account" : "/login";
  if (variant === "mobile") {
    return (
      <div className="mt-2 border-t border-tp-line pt-2">
        <Link href={href} className="block rounded px-3 py-2.5 text-sm font-semibold text-tp-green">{me.signedIn ? "My account" : "Sign in"}</Link>
        {!me.signedIn && <Link href="/register" className="block rounded px-3 py-2.5 text-sm font-semibold text-tp-green">Create account</Link>}
        {me.signedIn && me.staff && <Link href="/admin" className="block rounded px-3 py-2.5 text-sm font-semibold text-tp-green">Admin</Link>}
      </div>
    );
  }
  return (
    <>
      <Link href={href} className="hidden items-center gap-1.5 rounded px-3 py-1.5 text-sm font-semibold hover:bg-gray-100 sm:flex">
        <User size={16} />{me.signedIn ? "Account" : "Sign in"}
        {!!me.unread && <span aria-label={`${me.unread} unread notifications`} className="rounded-full bg-tp-green px-1.5 text-xs font-bold text-white">{me.unread > 99 ? "99+" : me.unread}</span>}
      </Link>
      {!me.signedIn && <Link href="/register" className="hidden rounded bg-tp-green px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-tp-green-dark sm:block">Join</Link>}
    </>
  );
}
