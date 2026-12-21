// Pure helper (no DB / server-only imports) so it can be unit-tested.
const CLOUDINARY_URL = /res\.cloudinary\.com\/[^/]+\/image\/upload\/(?:[^/"'\s]+\/)*?v\d+\/([^"'\s<>?#]+?)(?:\.[a-zA-Z0-9]+)?(?=["'\s<>?#]|$)/g;

/** Pulls Cloudinary public IDs out of article HTML, ignoring transformation segments and extensions. */
export function extractPublicIds(html: string): string[] {
  const ids = new Set<string>();
  for (const m of html.matchAll(CLOUDINARY_URL)) {
    try { ids.add(decodeURIComponent(m[1])); } catch { ids.add(m[1]); }
  }
  return [...ids];
}

