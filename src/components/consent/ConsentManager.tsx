"use client";

import { useCallback, useEffect, useState } from "react";
import Script from "next/script";
import Link from "next/link";
import { CONSENT_COOKIE, CONSENT_VERSION, parseConsent, type Consent } from "@/lib/consent";

const GA_RE = /^G-[A-Z0-9]{4,20}$/;
const ADS_RE = /^(ca-)?pub-\d{8,24}$/;
export const OPEN_CONSENT_EVENT = "tp:open-consent";

function readCookie(): Consent | null {
  const m = document.cookie.split("; ").find((c) => c.startsWith(`${CONSENT_COOKIE}=`));
  return parseConsent(m?.slice(CONSENT_COOKIE.length + 1));
}
function writeCookie(c: Consent) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify(c))}; Max-Age=${180 * 86400}; Path=/; SameSite=Lax${secure}`;
}
function clearGoogleCookies() {
  for (const name of document.cookie.split("; ").map((c) => c.split("=")[0])) {
    if (name.startsWith("_ga") || name === "__gads" || name === "__gpi") document.cookie = `${name}=; Max-Age=0; Path=/`;
  }
}

/**
 * Consent banner plus gated loading of Google Analytics and AdSense. Neither script is requested
 * until the visitor opts in. Withdrawing consent reloads the page so loaded scripts are dropped.
 * NOTE: Google's EU/UK user-consent policy requires a Google-certified CMP for visitors in the EEA/UK.
 */
export function ConsentManager({ gaId, adsensePublisherId }: { gaId?: string; adsensePublisherId?: string }) {
  const [consent, setConsent] = useState<Consent | null>(null);
  const [ready, setReady] = useState(false);
  const [panel, setPanel] = useState(false);
  const [draft, setDraft] = useState({ analytics: false, advertising: false });

  useEffect(() => { const c = readCookie(); setConsent(c); if (c) setDraft(c); setReady(true); }, []);
  useEffect(() => {
    const open = () => setPanel(true);
    window.addEventListener(OPEN_CONSENT_EVENT, open);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, open);
  }, []);

  const save = useCallback((analytics: boolean, advertising: boolean) => {
    const withdrew = !!consent && ((consent.analytics && !analytics) || (consent.advertising && !advertising));
    const next: Consent = { v: CONSENT_VERSION, analytics, advertising, ts: Date.now() };
    writeCookie(next); setConsent(next); setPanel(false);
    const grantedAds = advertising && !consent?.advertising;
    if (withdrew) clearGoogleCookies();
    if (withdrew || grantedAds) location.reload();
  }, [consent]);

  const ga = gaId && GA_RE.test(gaId) ? gaId : null;
  const ads = adsensePublisherId && ADS_RE.test(adsensePublisherId) ? adsensePublisherId.replace(/^(ca-)?/, "ca-") : null;
  const showBanner = ready && (!consent || panel);

  return (
    <>
      {consent?.analytics && ga && (<>
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" />
        <Script id="ga-init" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${ga}');`}</Script>
      </>)}
      {consent?.advertising && ads && <Script src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ads}`} strategy="afterInteractive" crossOrigin="anonymous" async />}

      {showBanner && (
        <div role="dialog" aria-label="Cookie preferences" className="fixed inset-x-0 bottom-0 z-[60] border-t border-tp-line bg-white p-4 shadow-[0_-4px_20px_rgba(0,0,0,.12)]">
          <div className="mx-auto max-w-5xl">
            <p className="text-sm">We use essential cookies to run ToriPulse. With your permission we also use analytics and advertising cookies. <Link href="/cookies" className="font-semibold text-tp-green underline">Cookie policy</Link></p>
            {panel && (
              <div className="mt-3 space-y-2 text-sm">
                <label className="flex items-start gap-2 opacity-70"><input type="checkbox" checked disabled className="mt-1" /><span><strong>Essential</strong> — sign-in and security. Always on.</span></label>
                <label className="flex items-start gap-2"><input type="checkbox" checked={draft.analytics} onChange={(e) => setDraft({ ...draft, analytics: e.target.checked })} className="mt-1" /><span><strong>Analytics</strong> — helps us understand how the site is used.</span></label>
                <label className="flex items-start gap-2"><input type="checkbox" checked={draft.advertising} onChange={(e) => setDraft({ ...draft, advertising: e.target.checked })} className="mt-1" /><span><strong>Advertising</strong> — Google ads that help fund our journalism.</span></label>
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={() => save(true, true)} className="rounded bg-tp-green px-4 py-2 text-sm font-semibold text-white">Accept all</button>
              <button onClick={() => save(false, false)} className="rounded border border-tp-line px-4 py-2 text-sm font-semibold">Reject non-essential</button>
              {panel ? <button onClick={() => save(draft.analytics, draft.advertising)} className="rounded border border-tp-green px-4 py-2 text-sm font-semibold text-tp-green">Save my choices</button>
                : <button onClick={() => setPanel(true)} className="rounded px-4 py-2 text-sm font-semibold text-tp-green underline">Customise</button>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
