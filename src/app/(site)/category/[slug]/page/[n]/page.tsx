import { notFound, permanentRedirect } from "next/navigation";
import { parsePage } from "@/lib/pagination";
import { CategoryView, categoryMetadata } from "../../_shared";

export const revalidate = 60;
export function generateStaticParams() { return []; }

type Props = { params: Promise<{ slug: string; n: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug, n } = await params; const page = parsePage(n);
  return page ? categoryMetadata(slug, page) : { robots: { index: false } };
}
export default async function Page({ params }: Props) {
  const { slug, n } = await params; const page = parsePage(n);
  if (!page) notFound();
  if (page === 1) permanentRedirect(`/category/${slug}`); // page 1 has one canonical URL
  return <CategoryView slug={slug} page={page!} />;
}
