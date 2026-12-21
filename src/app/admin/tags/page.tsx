import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { Flash } from "@/components/Flash";
import { createTagAction, renameTagAction, deleteTagAction } from "@/lib/content/taxonomy-actions";

export const metadata = { title: "Tags" };
export const dynamic = "force-dynamic";

const input = "rounded border border-tp-line px-2.5 py-1.5 text-sm";
const btn = "rounded border border-tp-line px-2.5 py-1 text-xs font-medium hover:bg-gray-50";

export default async function TagsPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requirePermission("tag.manage");
  const { error, ok } = await searchParams;
  const tags = await db.tag.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { articles: true } } }, take: 500 });
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">Tags</h1>
      <Flash error={error} ok={ok} />
      <form action={createTagAction} className="mb-6 flex gap-2"><input name="name" required placeholder="New tag" className={`${input} w-64`} /><button className="rounded bg-tp-green px-4 py-1.5 text-sm font-semibold text-white">Add tag</button></form>
      <div className="overflow-x-auto rounded border border-tp-line bg-white">
        <table className="w-full min-w-[520px] text-left text-sm"><tbody>
          {tags.length === 0 && <tr><td className="p-6 text-center text-tp-muted">No tags yet. Tags are also created from the article editor.</td></tr>}
          {tags.map((t) => (
            <tr key={t.id} className="border-b border-tp-line last:border-0">
              <td className="p-3"><form action={renameTagAction} className="flex gap-2"><input type="hidden" name="id" value={t.id} /><input name="name" defaultValue={t.name} className={input} /><button className={btn}>Rename</button></form></td>
              <td className="p-3 text-xs text-tp-muted">/{t.slug} · {t._count.articles} article{t._count.articles === 1 ? "" : "s"}</td>
              <td className="p-3 text-right"><form action={deleteTagAction}><input type="hidden" name="id" value={t.id} /><button className={`${btn} text-red-700`}>Delete</button></form></td>
            </tr>
          ))}
        </tbody></table>
      </div>
    </>
  );
}
