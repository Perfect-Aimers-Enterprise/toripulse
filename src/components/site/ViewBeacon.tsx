"use client";
import { useEffect } from "react";

/** Counts one view per browser session. Runs after load, so crawlers that don't execute JS aren't counted. */
export function ViewBeacon({ articleId }: { articleId: string }) {
  useEffect(() => {
    const key = `tp:view:${articleId}`;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch { /* storage blocked: still count once */ }
    void fetch("/api/views", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ articleId }), keepalive: true }).catch(() => {});
  }, [articleId]);
  return null;
}
