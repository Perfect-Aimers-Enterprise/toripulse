/**
 * Public pages are statically cached (ISR). A few of them are first generated during `next build`,
 * which may run before the database is reachable. During the build only, fall back to an empty result
 * instead of failing the deploy; at runtime errors are never swallowed.
 */
export async function buildSafe<T>(fn: () => Promise<T>, fallback: NoInfer<T>): Promise<T> {
  try { return await fn(); }
  catch (e) { if (process.env.NEXT_PHASE === "phase-production-build") return fallback; throw e; }
}
