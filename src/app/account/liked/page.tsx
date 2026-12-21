import Link from "next/link";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { StoryCard } from "@/components/site/ArticleCard";
import { CARD_SELECT } from "@/lib/content/queries";

export const metadata = { title: "Liked stories" };
export const dynamic = "force-dynamic";
const PAGE = 12;

export default async function Liked({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const u = (await getSessionUser())!;
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const where = { userId: u.id, article: { status: { in: ["PUBLISHED", "SCHEDULED"] as ("PUBLISHED" | "SCHEDULED")[] }, publishedAt: { lte: new Date() } } };
  const [total, likes] = await Promise.all([
    db.articleLike.count({ where }),
    db.articleLike.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { article: { select: CARD_SELECT } } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  return (
    <>
      {likes.length === 0 ? <p className="rounded border border-tp-line bg-white p-8 text-center text-tp-muted">You haven't liked any stories yet. Tap the heart on a story to save it here.</p>
        : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{likes.map((l) => <StoryCard key={l.article.id} a={l.article} />)}</div>}
      {pages > 1 && <div className="mt-6 flex justify-center gap-4 text-sm font-semibold">{page > 1 && <Link href={`?page=${page - 1}`} className="text-tp-green">← Newer</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link href={`?page=${page + 1}`} className="text-tp-green">Older →</Link>}</div>}
    </>
  );
}
