import Link from "next/link";
import { Menu, Search, ChevronDown } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { getNavCategories } from "@/lib/content/queries";
import { AccountLinks } from "./AccountLinks";

const INLINE = 7;

/** Identical for every visitor (so pages can be cached). Sign-in state is handled by <AccountLinks />. */
export async function Header() {
  const cats = await getNavCategories();
  const inline = cats.slice(0, INLINE);
  const more = cats.slice(INLINE);

  return (
    <header className="sticky top-0 z-40 border-b border-tp-line bg-white/95 backdrop-blur">
      <div className="h-1 bg-tp-brand" />
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
        <details className="group relative lg:hidden">
          <summary aria-label="Open menu" className="cursor-pointer list-none rounded p-2 hover:bg-gray-100"><Menu size={22} /></summary>
          <nav className="absolute left-0 top-12 max-h-[75vh] w-72 overflow-y-auto rounded border border-tp-line bg-white p-3 shadow-xl">
            <form action="/search" className="mb-3 flex gap-2"><input name="q" required minLength={2} placeholder="Search ToriPulse" className="w-full rounded border border-tp-line px-3 py-2 text-sm" /><button aria-label="Search" className="rounded bg-tp-green px-3 text-white"><Search size={16} /></button></form>
            {cats.map((c) => <Link key={c.id} href={`/category/${c.slug}`} className="block rounded px-3 py-2.5 text-sm font-medium hover:bg-gray-100">{c.name}</Link>)}
            <AccountLinks variant="mobile" />
          </nav>
        </details>

        <Link href="/" aria-label="ToriPulse home" className="shrink-0"><Logo priority height={44} className="h-9 md:h-11" /></Link>

        <nav aria-label="Categories" className="ml-4 hidden flex-1 items-center gap-1 lg:flex">
          {inline.map((c) => <Link key={c.id} href={`/category/${c.slug}`} className="rounded px-2.5 py-1.5 text-sm font-semibold hover:bg-gray-100 hover:text-tp-green">{c.name}</Link>)}
          {more.length > 0 && (
            <details className="relative">
              <summary className="flex cursor-pointer list-none items-center gap-1 rounded px-2.5 py-1.5 text-sm font-semibold hover:bg-gray-100">More <ChevronDown size={14} /></summary>
              <div className="absolute right-0 top-9 w-52 rounded border border-tp-line bg-white p-1 shadow-xl">{more.map((c) => <Link key={c.id} href={`/category/${c.slug}`} className="block rounded px-3 py-2 text-sm hover:bg-gray-100">{c.name}</Link>)}</div>
            </details>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <Link href="/search" aria-label="Search" className="rounded p-2 hover:bg-gray-100"><Search size={20} /></Link>
          <AccountLinks variant="desktop" />
        </div>
      </div>
    </header>
  );
}
