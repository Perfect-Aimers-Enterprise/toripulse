"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { NewsletterForm, NL_SUBSCRIBED_KEY } from "./NewsletterForm";

const DISMISS_KEY = "tp:nl:dismissed";
const QUIET_DAYS = 30;

/**
 * Compact bottom sheet (not a full-screen interstitial, which hurts mobile search ranking
 * and usability). Never shown again for 30 days after dismissal, or ever once subscribed.
 */
export function NewsletterPopup({ enabled, delaySeconds, heading, message }: { enabled: boolean; delaySeconds: number; heading: string; message: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enabled || pathname.startsWith("/newsletter") || pathname.startsWith("/contact")) return;
    try {
      const d = Number(localStorage.getItem(DISMISS_KEY));
      if (localStorage.getItem(NL_SUBSCRIBED_KEY) || (d && Date.now() - d < QUIET_DAYS * 86400e3)) return;
    } catch { /* storage unavailable: fall through and show once per page load */ }
    const t = setTimeout(() => setOpen(true), delaySeconds * 1000);
    return () => clearTimeout(t);
  }, [enabled, delaySeconds, pathname]);

  const close = () => { setOpen(false); try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* ignore */ } };
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-50 p-3 sm:inset-auto sm:bottom-6 sm:right-6 sm:w-[26rem] sm:p-0">
      <div ref={ref} role="dialog" aria-modal="false" aria-labelledby="nl-popup-title" className="relative rounded-lg border border-tp-line bg-white p-5 shadow-2xl">
        <button onClick={close} aria-label="Close" className="absolute right-2 top-2 rounded p-1.5 text-tp-muted hover:bg-gray-100"><X size={18} /></button>
        <h2 id="nl-popup-title" className="pr-6 text-lg font-extrabold leading-snug">{heading}</h2>
        <p className="mb-3 mt-1 text-sm text-tp-muted">{message}</p>
        <NewsletterForm source="popup" />
        <button onClick={close} className="mt-2 text-xs text-tp-muted underline">No thanks</button>
      </div>
    </div>
  );
}
