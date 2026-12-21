import "server-only";
import { db } from "@/lib/db";
import type { SessionUser } from "@/lib/auth/session";

export async function articleFormOptions(me: SessionUser) {
  const [categories, staff, mine, idents] = await Promise.all([
    db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    db.companyStaff.findMany({ where: { suspendedAt: null }, include: { user: { select: { fullName: true } } }, orderBy: { appointedAt: "asc" } }),
    db.companyStaff.findUnique({ where: { userId: me.id }, select: { id: true } }),
    db.editorialIdentity.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return {
    categories,
    authors: [
      ...staff.map((s) => ({ value: `staff:${s.id}`, name: s.displayName || s.user.fullName })),
      ...idents.map((i) => ({ value: `identity:${i.id}`, name: `${i.name} (editorial)` })),
    ],
    defaultAuthor: mine ? `staff:${mine.id}` : "",
    can: { publish: me.isOwner || me.permissions.has("article.publish"), submit: me.isOwner || me.permissions.has("article.submit") },
  };
}
