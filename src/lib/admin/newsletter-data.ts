import "server-only";
import { db } from "@/lib/db";

export async function audienceCounts() {
  const [topics, all] = await Promise.all([
    db.category.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { slug: true, name: true } }),
    db.newsletterSubscriber.count({ where: { status: "ACTIVE" } }),
  ]);
  const bySlug: Record<string, number> = {};
  for (const t of topics) {
    bySlug[t.slug] = await db.newsletterSubscriber.count({ where: { status: "ACTIVE", OR: [{ segments: { isEmpty: true } }, { segments: { has: t.slug } }] } });
  }
  return { topics, counts: { all, bySlug } };
}
