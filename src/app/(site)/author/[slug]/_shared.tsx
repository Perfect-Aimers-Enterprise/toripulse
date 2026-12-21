import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAuthorPage } from "@/lib/content/queries";
import { Listing } from "@/components/site/Listing";
import { SITE_URL } from "@/lib/site";
import { pageHref } from "@/lib/pagination";
import { BRAND } from "@/lib/brand";
import { optimizedUrl } from "@/lib/images";

export async function authorMetadata(slug: string, page: number): Promise<Metadata> {
  const data = await getAuthorPage(slug, page);
  if (!data) return { title: "Author not found", robots: { index: false } };
  return {
    title: `${data.profile.name} — stories${page > 1 ? ` – Page ${page}` : ""}`,
    description: data.profile.bio?.slice(0, 160) || `Stories by ${data.profile.name} on ${BRAND.name}.`,
    alternates: { canonical: `${SITE_URL}${pageHref(`/author/${slug}`, page)}` },
  };
}

export async function AuthorView({ slug, page }: { slug: string; page: number }) {
  const data = await getAuthorPage(slug, page);
  if (!data || (page > 1 && page > data.pages)) notFound();
  const { profile } = data;
  const person = {
    "@context": "https://schema.org", "@type": "ProfilePage",
    mainEntity: { "@type": profile.kind === "identity" ? "Organization" : "Person", name: profile.name, url: `${SITE_URL}/author/${slug}`, ...(profile.bio && { description: profile.bio }), ...(profile.photoUrl && { image: profile.photoUrl }), worksFor: { "@type": "Organization", name: BRAND.name, url: SITE_URL } },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person).replace(/</g, "\\u003c") }} />
      <header className="mb-8 flex flex-col items-start gap-4 border-b-2 border-tp-brand pb-5 sm:flex-row sm:items-center">
        {profile.photoUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={optimizedUrl(profile.photoUrl, 240)} alt={profile.name} width={96} height={96} className="h-24 w-24 rounded-full object-cover" />
          : <div aria-hidden className="flex h-24 w-24 items-center justify-center rounded-full bg-tp-brand/15 text-3xl font-extrabold text-tp-green">{profile.name.charAt(0)}</div>}
        <div><h1 className="text-3xl font-extrabold">{profile.name}</h1><p className="text-sm text-tp-muted">{data.total} published {data.total === 1 ? "story" : "stories"}{profile.kind === "identity" ? " · Editorial team" : ""}</p>{profile.bio && <p className="mt-2 max-w-2xl">{profile.bio}</p>}</div>
      </header>
      <Listing articles={data.articles} page={page} pages={data.pages} base={`/author/${slug}`} empty="No stories yet." />
    </>
  );
}
