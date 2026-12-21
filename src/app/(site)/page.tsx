import Link from "next/link";
import { getHomepage } from "@/lib/content/queries";
import { LeadCard, StoryCard, CompactCard, RankedItem, SectionHeading } from "@/components/site/ArticleCard";
import { BRAND } from "@/lib/brand";
import { AdSlot } from "@/components/ads/AdSlot";
import { optimizedUrl } from "@/lib/images";
import { NewsletterForm } from "@/components/site/NewsletterForm";
import { SITE_URL } from "@/lib/site";
import { LOGO } from "@/lib/brand-assets";
import { getCompany } from "@/lib/settings";

export const revalidate = 60; // cached; refreshed on publish and at most every 60s
export const metadata = { title: { absolute: `${BRAND.name} — ${BRAND.tagline}` }, alternates: { canonical: "/" } };

export default async function Home() {
  const [h, company] = await Promise.all([getHomepage(), getCompany()]);
  const org = { "@context": "https://schema.org", "@type": "NewsMediaOrganization", name: BRAND.name, url: SITE_URL, slogan: BRAND.tagline, logo: `${SITE_URL}${LOGO.square512}`, ...(company.email && { email: company.email }), sameAs: Object.values(company.social).filter(Boolean) };
  const orgJson = <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(org).replace(/</g, "\\u003c") }} />;
  if (!h.lead) {
    return (<div className="py-24 text-center">{orgJson}<h1 className="text-3xl font-extrabold text-tp-green">{BRAND.name}</h1><p className="mt-2 text-tp-muted">Our first stories are on their way. Please check back soon.</p></div>);
  }
  return (
    <div className="space-y-12">
      {orgJson}
      <AdSlot code="HOME_TOP_LEADERBOARD" />
      <section className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2"><LeadCard a={h.lead} /></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">{h.secondary.slice(0, 3).map((a) => <CompactCard key={a.id} a={a} />)}</div>
      </section>

      {h.secondary[3] && <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{h.secondary.slice(3).concat(h.picks.slice(0, 3)).slice(0, 4).map((a) => <StoryCard key={a.id} a={a} />)}</section>}

      <div className="grid gap-10 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <SectionHeading title="Latest stories" />
          <div className="space-y-5">{h.recent.map((a) => <CompactCard key={a.id} a={a} />)}</div>
        </section>
        <aside className="space-y-10">
          <AdSlot code="HOME_SIDEBAR" />
          {h.trending.length > 0 && <section><SectionHeading title="Trending today" /><ul>{h.trending.map((a, i) => <RankedItem key={a.id} a={a} rank={i + 1} />)}</ul></section>}
          {h.mostRead.length > 0 && <section><SectionHeading title="Most read this week" /><ul>{h.mostRead.map((a, i) => <RankedItem key={a.id} a={a} rank={i + 1} />)}</ul></section>}
        </aside>
      </div>

      <AdSlot code="HOME_EDITORIAL_BANNER" />

      {h.picks.length > 0 && <section><SectionHeading title="Editor's picks" /><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{h.picks.map((a) => <StoryCard key={a.id} a={a} />)}</div></section>}

      {h.sections.map(({ category, articles }) => (
        <section key={category.id}>
          <SectionHeading title={category.name} href={`/category/${category.slug}`} />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{articles.map((a) => <StoryCard key={a.id} a={a} />)}</div>
        </section>
      ))}

      <section className="rounded-lg bg-tp-green px-5 py-8 text-white md:px-10"><div className="mx-auto max-w-2xl text-center"><h2 className="text-2xl font-extrabold md:text-3xl">Never miss a story</h2><p className="mb-4 mt-1 text-green-50">Join the ToriPulse newsletter for the day's top Nigerian news, stories and opinion.</p><div className="text-left [&_p]:text-green-100"><NewsletterForm source="homepage" dark /></div></div></section>

      {h.authors.length > 0 && (
        <section><SectionHeading title="Featured authors" />
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{h.authors.map((a) => (
            <li key={a.key}><Link href={a.href} className="flex gap-3 rounded border border-tp-line p-4 hover:border-tp-green">
              {a.photoUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={optimizedUrl(a.photoUrl, 160)} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-full object-cover" /> : <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-tp-brand/15 text-xl font-extrabold text-tp-green">{a.name.charAt(0)}</span>}
              <span><span className="block font-bold">{a.name}</span><span className="block text-xs text-tp-muted">{a.count} published {a.count === 1 ? "story" : "stories"}</span>{a.bio && <span className="mt-1 line-clamp-2 block text-sm">{a.bio}</span>}</span></Link></li>
          ))}</ul>
        </section>
      )}
    </div>
  );
}
