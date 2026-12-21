import { TagView, tagMetadata } from "./_shared";

export const revalidate = 60;
export function generateStaticParams() { return []; } // pages are generated on first visit, then cached

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) { return tagMetadata((await params).slug, 1); }
export default async function Page({ params }: Props) { return <TagView slug={(await params).slug} page={1} />; }
