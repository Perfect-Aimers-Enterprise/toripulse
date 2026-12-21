"use client";
import { createContext, useContext, useEffect, useState } from "react";

/**
 * Public pages are cached and identical for everyone, so "who is signed in" is fetched in the browser
 * after load (one small request shared by the header, comment forms and like button).
 */
export type Me = { ready: boolean; signedIn: boolean; name?: string; unread?: number; staff?: boolean };
const Ctx = createContext<Me>({ ready: false, signedIn: false });
export const useMe = () => useContext(Ctx);

export function MeProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me>({ ready: false, signedIn: false });
  useEffect(() => {
    let off = false;
    fetch("/api/me", { cache: "no-store" }).then((r) => r.json()).then((j) => !off && setMe({ ready: true, ...j })).catch(() => !off && setMe({ ready: true, signedIn: false }));
    return () => { off = true; };
  }, []);
  return <Ctx.Provider value={me}>{children}</Ctx.Provider>;
}
