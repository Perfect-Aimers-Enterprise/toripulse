import Link from "next/link";
import { Cover } from "./Cover";
import { articlePath, formatDate } from "@/lib/site";
import { authorName, type CardArticle } from "@/lib/content/queries";

const Meta = ({ a }: { a: CardArticle }) => (
  <p className="text-xs text-tp-muted"><Link href={`/category/${a.category.slug}`} className="font-semibold uppercase text-tp-green hover:underline">{a.category.name}</Link> · {formatDate(a.publishedAt)}</p>
);

export function LeadCard({ a }: { a: CardArticle }) {
  return (
    <article className="group relative overflow-hidden rounded bg-tp-ink">
      <Cover src={a.featuredImage?.url} alt={a.featuredImage?.altText ?? a.title} sizes="(min-width:1024px) 720px, 100vw" priority className="aspect-[16/10] w-full opacity-90 transition group-hover:opacity-100" />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-4 pt-16 text-white md:p-6">
        <span className="rounded bg-tp-green px-2 py-0.5 text-xs font-bold uppercase">{a.category.name}</span>
        <h2 className="mt-2 text-2xl font-extrabold leading-tight md:text-3xl"><Link href={articlePath(a.slug)} className="after:absolute after:inset-0">{a.title}</Link></h2>
        <p className="mt-1 hidden text-sm text-gray-200 md:block">{a.excerpt}</p>
        <p className="mt-2 text-xs text-gray-300">{authorName(a)} · {formatDate(a.publishedAt)}</p>
      </div>
    </article>
  );
}

export function StoryCard({ a }: { a: CardArticle }) {
  return (
    <article className="group">
      <Link href={articlePath(a.slug)} className="block overflow-hidden rounded">
        <Cover src={a.featuredImage?.url} alt={a.featuredImage?.altText ?? a.title} sizes="(min-width:1024px) 280px, (min-width:640px) 45vw, 100vw" className="aspect-[16/10] w-full transition group-hover:scale-[1.03]" />
      </Link>
      <div className="mt-2 space-y-1"><Meta a={a} /><h3 className="font-bold leading-snug"><Link href={articlePath(a.slug)} className="hover:text-tp-green">{a.title}</Link></h3></div>
    </article>
  );
}

export function CompactCard({ a }: { a: CardArticle }) {
  return (
    <article className="flex gap-3">
      <Link href={articlePath(a.slug)} className="block w-28 shrink-0 overflow-hidden rounded sm:w-32">
        <Cover src={a.featuredImage?.url} alt={a.featuredImage?.altText ?? a.title} sizes="128px" className="aspect-[4/3] w-full" />
      </Link>
      <div className="min-w-0 space-y-1"><Meta a={a} /><h3 className="text-sm font-bold leading-snug sm:text-base"><Link href={articlePath(a.slug)} className="hover:text-tp-green">{a.title}</Link></h3></div>
    </article>
  );
}

export function RankedItem({ a, rank }: { a: CardArticle; rank: number }) {
  return (
    <li className="flex gap-3 border-b border-tp-line py-3 last:border-0">
      <span className="w-7 shrink-0 text-2xl font-extrabold text-tp-green/70">{rank}</span>
      <div><h3 className="font-semibold leading-snug"><Link href={articlePath(a.slug)} className="hover:text-tp-green">{a.title}</Link></h3><p className="mt-0.5 text-xs text-tp-muted">{a.category.name}</p></div>
    </li>
  );
}

export function SectionHeading({ title, href }: { title: string; href?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between border-b-2 border-tp-green">
      <h2 className="-mb-0.5 border-b-2 border-tp-green pb-1 text-lg font-extrabold uppercase tracking-wide">{title}</h2>
      {href && <Link href={href} className="pb-1 text-sm font-semibold text-tp-green hover:underline">View all</Link>}
    </div>
  );
}
