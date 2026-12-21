import "server-only";
import { revalidatePath } from "next/cache";

/** Public pages are cached for up to 60s; call these after content changes so they refresh at once. */
export function revalidateEditorial(articleSlug?: string, oldSlug?: string) {
  revalidatePath("/");
  for (const s of [articleSlug, oldSlug]) if (s) revalidatePath(`/news/${s}`);
  for (const p of ["/category/[slug]", "/category/[slug]/page/[n]", "/tag/[slug]", "/tag/[slug]/page/[n]", "/author/[slug]", "/author/[slug]/page/[n]"]) revalidatePath(p, "page");
}
/** Navigation, footer, company details, ads: anything shown on every page. */
export const revalidateSite = () => revalidatePath("/", "layout");
