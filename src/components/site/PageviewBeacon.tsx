"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** Cookieless first-party page-view counter. The first view of a session carries referrer/UTM; later views are 'internal'. */
export function PageviewBeacon() {
  const pathname = usePathname();
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    let first = true;
    try { first = !sessionStorage.getItem("tp:pv"); sessionStorage.setItem("tp:pv", "1"); } catch { /* count as a first view */ }
    const q = new URLSearchParams(location.search);
    void fetch("/api/pv", {
      method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
      body: JSON.stringify({ path: pathname, ...(first ? { referrer: document.referrer || undefined, utmSource: q.get("utm_source") ?? undefined, utmMedium: q.get("utm_medium") ?? undefined } : { internal: true }) }),
    }).catch(() => {});
  }, [pathname]);
  return null;
}
