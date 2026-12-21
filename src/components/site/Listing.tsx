import Link from "next/link";
import { StoryCard } from "./ArticleCard";
import { pageHref } from "@/lib/pagination";
import type { CardArticle } from "@/lib/content/queries";

export function Pagination({ base, page, pages }: { base: string; page: number; pages: number }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-4 text-sm font-semibold">
      {page > 1 && <Link href={pageHref(base, page - 1)} rel="prev" className="text-tp-green">← Newer</Link>}
      <span>Page {page} of {pages}</span>
      {page < pages && <Link href={pageHref(base, page + 1)} rel="next" className="text-tp-green">Older →</Link>}
    </nav>
  );
}

export function Listing({ articles, page, pages, base, empty = "Nothing here yet.", before }: { articles: CardArticle[]; page: number; pages: number; base: string; empty?: string; before?: React.ReactNode }) {
  return (
    <>
      {before}
      {articles.length === 0 ? <p className="py-16 text-center text-tp-muted">{empty}</p> : <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{articles.map((a) => <StoryCard key={a.id} a={a} />)}</div>}
      <Pagination base={base} page={page} pages={pages} />
    </>
  );
}
