import { db } from "@/lib/db";
import { savePreferencesAction } from "@/lib/newsletter/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Newsletter topics", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string; done?: string }> }) {
  const { token, done } = await searchParams;
  const sub = token ? await db.newsletterSubscriber.findUnique({ where: { unsubscribeToken: token } }) : null;
  if (!sub || sub.status !== "ACTIVE") return <div className="mx-auto max-w-md py-12 text-center"><h1 className="text-2xl font-extrabold">This link isn't valid.</h1></div>;
  const cats = await db.category.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { slug: true, name: true } });
  const all = sub.segments.length === 0;
  return (
    <div className="mx-auto max-w-md py-8">
      <h1 className="mb-1 text-3xl font-extrabold">Newsletter topics</h1>
      <p className="mb-5 text-tp-muted">Choose what you'd like to hear about. Leave everything ticked to get all newsletters.</p>
      {done === "1" && <p role="status" className="mb-4 rounded bg-green-50 p-3 text-sm text-tp-green-dark">Preferences saved.</p>}
      <form action={savePreferencesAction} className="space-y-2">
        <input type="hidden" name="token" value={token} />
        {cats.map((c) => <label key={c.slug} className="flex items-center gap-2"><input type="checkbox" name="topic" value={c.slug} defaultChecked={all || sub.segments.includes(c.slug)} /> {c.name}</label>)}
        <button className="mt-4 rounded bg-tp-green px-5 py-2.5 font-semibold text-white">Save preferences</button>
      </form>
    </div>
  );
}
