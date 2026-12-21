"use client";
import { useEffect, useRef } from "react";

/** Records one impression per ad per browser session, once at least half the ad has been on screen. */
export function AdImpression({ id }: { id: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const key = `tp:imp:${id}`;
    try { if (sessionStorage.getItem(key)) return; } catch { /* count anyway */ }
    const el = ref.current?.parentElement;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      try { sessionStorage.setItem(key, "1"); } catch { /* ignore */ }
      void fetch("/api/ads/impression", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }), keepalive: true }).catch(() => {});
    }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, [id]);
  return <span ref={ref} hidden />;
}
