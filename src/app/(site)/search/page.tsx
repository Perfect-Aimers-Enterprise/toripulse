import { searchArticles } from "@/lib/content/queries";
import { CompactCard } from "@/components/site/ArticleCard";
import { Search } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "Search", robots: { index: false, follow: true } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const results = q.length >= 2 ? await searchArticles(q) : null;
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-4 text-3xl font-extrabold">Search</h1>
      <form action="/search" className="mb-8 flex gap-2">
        <input name="q" defaultValue={q} autoFocus required minLength={2} maxLength={100} placeholder="Search stories" className="w-full rounded border border-tp-line px-4 py-3 outline-none focus:border-tp-green" />
        <button className="flex items-center gap-2 rounded bg-tp-green px-5 font-semibold text-white"><Search size={18} /> Search</button>
      </form>
      {results && (results.length === 0 ? <p className="text-tp-muted">No stories found for “{q}”.</p> : (
        <><p className="mb-4 text-sm text-tp-muted">{results.length} result{results.length === 1 ? "" : "s"} for “{q}”</p><div className="space-y-5">{results.map((a) => <CompactCard key={a.id} a={a} />)}</div></>
      ))}
    </div>
  );
}
