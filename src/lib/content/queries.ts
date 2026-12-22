import "server-only";
import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { buildSafe } from "@/lib/build-safe";
import { bylineName, bylineHref } from "@/lib/content/byline";

const authorSelect = { displayName: true, slug: true, isPublicProfile: true, user: { select: { fullName: true } } } satisfies Prisma.CompanyStaffSelect;
const editorialSelect = { name: true, slug: true, isActive: true } satisfies Prisma.EditorialIdentitySelect;

const cardSelect = {
  id: true, title: true, slug: true, excerpt: true, publishedAt: true,
  category: { select: { name: true, slug: true } },
  featuredImage: { select: { url: true, altText: true } },
  author: { select: authorSelect },
  editorial: { select: editorialSelect },
} satisfies Prisma.ArticleSelect;

export type CardArticle = Prisma.ArticleGetPayload<{ select: typeof cardSelect }>;
export const authorName = bylineName;
export const authorHref = bylineHref;
export const CARD_SELECT = cardSelect;

/** Published articles, plus scheduled ones whose time has arrived (scheduling needs no cron to take effect). */
export const live = (): Prisma.ArticleWhereInput => ({ status: { in: ["PUBLISHED", "SCHEDULED"] }, publishedAt: { lte: new Date() }, category: { isActive: true } });
const newest = { publishedAt: "desc" } as const;
export const PAGE_SIZE = 12;

export const getNavCategories = cache(() =>
  buildSafe(() => db.category.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, slug: true } }), []));

export type HomeAuthor = { key: string; name: string; bio: string | null; photoUrl: string | null; href: string; count: number };
const EMPTY_HOME = { lead: null as CardArticle | null, secondary: [] as CardArticle[], recent: [] as CardArticle[], trending: [] as CardArticle[], picks: [] as CardArticle[], mostRead: [] as CardArticle[], sections: [] as { category: { id: string; name: string; slug: string }; articles: CardArticle[] }[], authors: [] as HomeAuthor[] };

export async function getHomepage(): Promise<typeof EMPTY_HOME> {
  return buildSafe<typeof EMPTY_HOME>(async () => {
    const where = live();
    const [featured, latest, trending, picks, weekly, cats, staff, idents] = await Promise.all([
      db.article.findMany({ where: { ...where, isFeatured: true }, orderBy: newest, take: 1, select: cardSelect }),
      db.article.findMany({ where, orderBy: newest, take: 14, select: cardSelect }),
      db.article.findMany({ where: { ...where, isTrending: true }, orderBy: newest, take: 6, select: cardSelect }),
      db.article.findMany({ where: { ...where, isEditorsPick: true }, orderBy: newest, take: 4, select: cardSelect }),
      db.articleDailyView.groupBy({ by: ["articleId"], where: { day: { gte: new Date(Date.now() - 7 * 86400e3) } }, _sum: { views: true }, orderBy: { _sum: { views: "desc" } }, take: 12 }),
      db.category.findMany({ where: { isActive: true, showOnHome: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, slug: true } }),
      db.companyStaff.findMany({ where: { isFeaturedAuthor: true, isPublicProfile: true, suspendedAt: null, slug: { not: null } }, select: { id: true, slug: true, displayName: true, publicBio: true, photoUrl: true, user: { select: { fullName: true } }, _count: { select: { articles: { where: live() } } } }, take: 6 }),
      db.editorialIdentity.findMany({ where: { isFeatured: true, isActive: true }, select: { id: true, slug: true, name: true, bio: true, photoUrl: true, _count: { select: { articles: { where: live() } } } }, take: 6 }),
    ]);

    const lead = featured[0] ?? latest[0] ?? null;
    const rest = latest.filter((a) => a.id !== lead?.id);
    const weeklyIds = weekly.map((w) => w.articleId);
    const weeklyArticles = weeklyIds.length ? await db.article.findMany({ where: { ...where, id: { in: weeklyIds } }, select: cardSelect }) : [];
    const mostRead = weeklyIds.map((id) => weeklyArticles.find((a) => a.id === id)).filter((a): a is CardArticle => !!a).slice(0, 5);
    const sections = (await Promise.all(cats.map(async (c) => ({ category: c, articles: await db.article.findMany({ where: { ...where, categoryId: c.id }, orderBy: newest, take: 4, select: cardSelect }) })))).filter((s) => s.articles.length);

    const authors: HomeAuthor[] = [
      ...staff.map((s) => ({ key: s.id, name: s.displayName ?? s.user.fullName, bio: s.publicBio, photoUrl: s.photoUrl, href: `/author/${s.slug}`, count: s._count.articles })),
      ...idents.map((i) => ({ key: i.id, name: i.name, bio: i.bio, photoUrl: i.photoUrl, href: `/author/${i.slug}`, count: i._count.articles })),
    ].filter((a) => a.count > 0);

    return { lead, secondary: rest.slice(0, 4), recent: rest.slice(4, 12), trending, picks, mostRead, sections, authors };
  }, EMPTY_HOME);
}

/** React cache() lets generateMetadata and the page share one query per render. */
export const getArticleBySlug = cache((slug: string) =>
  db.article.findFirst({
    where: { slug, ...live() },
    include: { category: true, tags: { include: { tag: true } }, featuredImage: true, author: { select: authorSelect }, editorial: { select: editorialSelect } },
  }));

export async function getRelated(articleId: string, categoryId: string, tagIds: string[]) {
  return db.article.findMany({
    where: { ...live(), id: { not: articleId }, OR: [{ categoryId }, ...(tagIds.length ? [{ tags: { some: { tagId: { in: tagIds } } } }] : [])] },
    orderBy: newest, take: 4, select: cardSelect,
  });
}

async function listing(where: Prisma.ArticleWhereInput, page: number) {
  const [total, articles] = await Promise.all([
    db.article.count({ where }),
    db.article.findMany({ where, orderBy: newest, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, select: cardSelect }),
  ]);
  return { articles, total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export const getCategoryPage = cache(async (slug: string, page: number) => {
  const category = await db.category.findFirst({ where: { slug, isActive: true } });
  return category ? { category, ...(await listing({ ...live(), categoryId: category.id }, page)) } : null;
});

export const getTagPage = cache(async (slug: string, page: number) => {
  const tag = await db.tag.findUnique({ where: { slug } });
  return tag ? { tag, ...(await listing({ ...live(), tags: { some: { tagId: tag.id } } }, page)) } : null;
});

export type AuthorProfile = { kind: "staff" | "identity"; name: string; bio: string | null; photoUrl: string | null; slug: string };

export const getAuthorPage = cache(async (slug: string, page: number) => {
  const staff = await db.companyStaff.findFirst({ where: { slug, isPublicProfile: true, suspendedAt: null }, select: { id: true, slug: true, displayName: true, publicBio: true, photoUrl: true, user: { select: { fullName: true } } } });
  const ident = staff ? null : await db.editorialIdentity.findFirst({ where: { slug, isActive: true } });
  if (!staff && !ident) return null;
  const profile: AuthorProfile = staff
    ? { kind: "staff", name: staff.displayName ?? staff.user.fullName, bio: staff.publicBio, photoUrl: staff.photoUrl, slug: staff.slug! }
    : { kind: "identity", name: ident!.name, bio: ident!.bio, photoUrl: ident!.photoUrl, slug: ident!.slug };
  return { profile, ...(await listing({ ...live(), ...(staff ? { authorId: staff.id } : { editorialId: ident!.id }) }, page)) };
});

export function searchArticles(q: string) {
  return db.article.findMany({
    where: { ...live(), OR: [{ title: { contains: q, mode: "insensitive" } }, { excerpt: { contains: q, mode: "insensitive" } }] },
    orderBy: newest, take: 20, select: cardSelect,
  });
}

/** Tags with fewer than 3 stories are thin content: they stay out of the sitemap and are marked noindex. */
export const MIN_TAG_STORIES = 3;
export async function getSitemapTaxonomy() {
  const [tags, staff, idents] = await Promise.all([
    db.tag.findMany({ select: { slug: true, _count: { select: { articles: { where: { article: live() } } } } } }),
    db.companyStaff.findMany({ where: { isPublicProfile: true, suspendedAt: null, slug: { not: null } }, select: { slug: true, _count: { select: { articles: { where: live() } } } } }),
    db.editorialIdentity.findMany({ where: { isActive: true }, select: { slug: true, _count: { select: { articles: { where: live() } } } } }),
  ]);
  return {
    tags: tags.filter((t) => t._count.articles >= MIN_TAG_STORIES).map((t) => t.slug),
    authors: [...staff, ...idents].filter((a) => a._count.articles > 0).map((a) => a.slug!),
  };
}
