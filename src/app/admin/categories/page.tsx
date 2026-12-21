import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { Flash } from "@/components/Flash";
import { createCategoryAction, updateCategoryAction, moveCategoryAction, deleteCategoryAction } from "@/lib/content/taxonomy-actions";

export const metadata = { title: "Categories" };
export const dynamic = "force-dynamic";

const input = "w-full rounded border border-tp-line px-2.5 py-2 text-sm";
const btn = "rounded border border-tp-line px-2.5 py-1 text-xs font-medium hover:bg-gray-50";

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requirePermission("category.manage");
  const { error, ok } = await searchParams;
  const cats = await db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { articles: true } } } });

  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">Categories</h1>
      <Flash error={error} ok={ok} />
      <section className="mb-8 rounded border border-tp-line bg-white p-4">
        <h2 className="mb-3 font-semibold">Add category</h2>
        <form action={createCategoryAction} className="grid gap-3 md:grid-cols-[1fr_2fr_auto]">
          <input name="name" required placeholder="Name" className={input} />
          <input name="description" placeholder="Description (optional)" className={input} />
          <button className="rounded bg-tp-green px-4 py-2 text-sm font-semibold text-white">Add</button>
        </form>
      </section>
      <div className="space-y-3">
        {cats.map((c, i) => (
          <details key={c.id} className="rounded border border-tp-line bg-white p-4">
            <summary className="flex cursor-pointer flex-wrap items-center gap-3 font-medium">
              <span>{c.name}</span>
              <span className="text-xs font-normal text-tp-muted">/{c.slug} · {c._count.articles} article{c._count.articles === 1 ? "" : "s"}{!c.isActive && " · inactive"}</span>
            </summary>
            <div className="mt-4 flex flex-wrap gap-2">
              <form action={moveCategoryAction}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="dir" value="up" /><button className={btn} disabled={i === 0}>↑ Move up</button></form>
              <form action={moveCategoryAction}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="dir" value="down" /><button className={btn} disabled={i === cats.length - 1}>↓ Move down</button></form>
              <form action={deleteCategoryAction}><input type="hidden" name="id" value={c.id} /><button className={`${btn} text-red-700`}>Delete</button></form>
            </div>
            <form action={updateCategoryAction} className="mt-4 grid gap-3 md:grid-cols-2">
              <input type="hidden" name="id" value={c.id} />
              <input name="name" defaultValue={c.name} required className={input} />
              <input name="description" defaultValue={c.description ?? ""} placeholder="Description" className={input} />
              <input name="seoTitle" defaultValue={c.seoTitle ?? ""} placeholder="SEO title" maxLength={70} className={input} />
              <input name="seoDescription" defaultValue={c.seoDescription ?? ""} placeholder="SEO description" maxLength={170} className={input} />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={c.isActive} /> Active (visible on the site)</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="showOnHome" defaultChecked={c.showOnHome} /> Show section on homepage</label>
              <button className="w-fit rounded bg-tp-green px-4 py-2 text-sm font-semibold text-white">Save changes</button>
            </form>
          </details>
        ))}
      </div>
    </>
  );
}
