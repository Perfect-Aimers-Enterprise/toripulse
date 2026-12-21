"use client";
import { useEffect, useState } from "react";
import { CONSENT_COOKIE, parseConsent } from "@/lib/consent";

declare global { interface Window { adsbygoogle?: unknown[] } }

/** Renders a Google ad unit only when the visitor has consented to advertising cookies; otherwise the fallback. */
export function AdSenseUnit({ client, slot, fallback }: { client: string; slot: string; fallback: React.ReactNode }) {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    const m = document.cookie.split("; ").find((c) => c.startsWith(`${CONSENT_COOKIE}=`));
    const ok = !!parseConsent(m?.slice(CONSENT_COOKIE.length + 1))?.advertising;
    setAllowed(ok);
    if (ok) try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch { /* blocked by an ad blocker */ }
  }, []);
  if (allowed === null) return null;
  if (!allowed) return <>{fallback}</>;
  return <ins className="adsbygoogle" style={{ display: "block" }} data-ad-client={client} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />;
}
