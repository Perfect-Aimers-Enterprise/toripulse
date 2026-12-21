import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PAGES, LEGAL_UPDATED } from "@/lib/content/legal";
import { getCompany } from "@/lib/settings";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600;
export function generateStaticParams() { return []; }
type Props = { params: Promise<{ page: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).page;
  const def = PAGES[slug];
  if (!def) return { title: "Not found", robots: { index: false } };
  return { title: def.title, description: def.description, alternates: { canonical: `${SITE_URL}/${slug}` } };
}

export default async function CompanyPage({ params }: Props) {
  const slug = (await params).page;
  const def = Object.hasOwn(PAGES, slug) ? PAGES[slug] : undefined;
  if (!def) notFound();
  const company = await getCompany();
  return (
    <article className="mx-auto max-w-3xl">
      <h1 className="mb-2 text-4xl font-extrabold">{def.title}</h1>
      <p className="mb-8 text-sm text-tp-muted">Last updated {LEGAL_UPDATED}</p>
      <div className="space-y-7">
        {def.sections(company).map((s) => (
          <section key={s.heading}><h2 className="mb-2 text-xl font-bold">{s.heading}</h2>{s.body.map((p, i) => <p key={i} className="mb-3 leading-relaxed">{p}</p>)}</section>
        ))}
      </div>
    </article>
  );
}
