"use client";
import { OPEN_CONSENT_EVENT } from "./ConsentManager";
export function CookieSettingsButton() {
  return <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))} className="hover:text-white">Cookie settings</button>;
}
