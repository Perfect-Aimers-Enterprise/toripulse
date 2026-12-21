// Pure helpers (no DB): a story's byline is either a staff member or an editorial identity (e.g. "ToriPulse Newsroom").
export type BylineSource = {
  author?: { displayName: string | null; slug: string | null; isPublicProfile: boolean; user: { fullName: string } } | null;
  editorial?: { name: string; slug: string; isActive: boolean } | null;
};

export const bylineName = (a: BylineSource) => a.editorial?.name ?? a.author?.displayName ?? a.author?.user.fullName ?? "ToriPulse Staff";

/** Link to the public author page, or null when the byline has no public page. */
export function bylineHref(a: BylineSource): string | null {
  if (a.editorial) return a.editorial.isActive ? `/author/${a.editorial.slug}` : null;
  return a.author?.isPublicProfile && a.author.slug ? `/author/${a.author.slug}` : null;
}

/** Form values look like "staff:<id>" or "identity:<id>". */
export function parseByline(v: string | null | undefined): { kind: "staff" | "identity"; id: string } | null {
  const m = /^(staff|identity):([A-Za-z0-9_-]{5,40})$/.exec(v ?? "");
  return m ? { kind: m[1] as "staff" | "identity", id: m[2] } : null;
}
