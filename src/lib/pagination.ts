// Page 1 lives at the base URL (the canonical one); later pages at <base>/page/<n>. Real paths, not query strings, so they can be cached.
export const pageHref = (base: string, n: number) => (n <= 1 ? base : `${base}/page/${n}`);
export function parsePage(raw: string | undefined): number | null {
  if (!raw || !/^\d{1,4}$/.test(raw)) return null;
  const n = Number(raw);
  return n >= 1 ? n : null;
}
