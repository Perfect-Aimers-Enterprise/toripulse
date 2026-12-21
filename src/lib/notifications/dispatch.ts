import "server-only";
import { db } from "@/lib/db";
import { button, escapeHtml } from "@/lib/email";
import { optimizedUrl } from "@/lib/images";
import { appUrl, processCampaigns } from "@/lib/newsletter/service";

const WINDOW_MS = 48 * 3600e3; // never announce old stories (e.g. an archive import)

/**
 * Sends "new story" notifications exactly once per article: in-site to readers who haven't opted out,
 * and an email campaign to newsletter subscribers if the editor asked for it. The claim is atomic, so
 * the publish action, the first page view and the daily job can all call this safely.
 */
export async function claimAndDispatch(articleId: string) {
  const now = new Date();
  const claimed = await db.article.updateMany({
    where: { id: articleId, notifiedAt: null, status: { in: ["PUBLISHED", "SCHEDULED"] }, publishedAt: { lte: now, gte: new Date(now.getTime() - WINDOW_MS) } },
    data: { notifiedAt: now },
  });
  if (claimed.count !== 1) return false;

  const a = await db.article.findUnique({ where: { id: articleId }, include: { category: true, featuredImage: true } });
  if (!a) return false;
  const href = `/news/${a.slug}`;

  // In-site notifications, in chunks. Users with no preference row get the default (on).
  let cursor: string | undefined;
  for (;;) {
    const users = await db.user.findMany({
      where: { status: "ACTIVE", OR: [{ notificationPref: { is: null } }, { notificationPref: { is: { inSiteNewArticles: true } } }] },
      select: { id: true }, orderBy: { id: "asc" }, take: 1000, ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    });
    if (users.length === 0) break;
    await db.notification.createMany({ data: users.map((u) => ({ userId: u.id, type: "NEW_ARTICLE" as const, title: a.title, body: a.excerpt.slice(0, 200), href })) });
    cursor = users[users.length - 1].id;
    if (users.length < 1000) break;
  }

  if (a.notifySubscribers) {
    const img = a.featuredImage ? `<p><img src="${escapeHtml(optimizedUrl(a.featuredImage.url, 600))}" alt="" width="552" style="max-width:100%;border-radius:4px"></p>` : "";
    const html = `${img}<p style="font-size:12px;font-weight:bold;color:#138628;text-transform:uppercase">${escapeHtml(a.category.name)}</p><p style="font-size:18px">${escapeHtml(a.excerpt)}</p>${button(`${appUrl()}${href}`, "Read the story")}`;
    await db.newsletterCampaign.create({ data: { subject: a.title.slice(0, 150), contentHtml: html, segment: a.category.slug, status: "SENDING" } });
    await processCampaigns(40_000);
  }
  return true;
}
