import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { Flash } from "@/components/Flash";
import { AuthorPhoto } from "@/components/admin/AuthorPhoto";
import { updateStaffProfileAction, createIdentityAction, updateIdentityAction, deleteIdentityAction } from "@/lib/admin/author-actions";

export const metadata = { title: "Authors & bylines" };
export const dynamic = "force-dynamic";
const input = "w-full rounded border border-tp-line px-3 py-2 text-sm";
const lbl = "block text-xs font-semibold uppercase tracking-wide text-tp-muted";

export default async function AuthorsPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requirePermission("staff.manage");
  const sp = await searchParams;
  const [staff, idents] = await Promise.all([
    db.companyStaff.findMany({ orderBy: { appointedAt: "asc" }, include: { user: { select: { fullName: true, email: true } }, _count: { select: { articles: true } } } }),
    db.editorialIdentity.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { articles: true } } } }),
  ]);
  return (
    <>
      <h1 className="mb-2 text-2xl font-bold">Authors &amp; bylines</h1>
      <p className="mb-6 max-w-3xl text-sm text-tp-muted">Control how names appear on stories. A staff member's public page is <strong>off by default</strong>; turn it on to link their byline to <code>/author/their-name</code>. An <strong>editorial identity</strong> is a byline with no login, such as “ToriPulse Newsroom”. It appears in the byline list when writing articles. This never gives anyone publishing access.</p>
      <Flash error={sp.error} ok={sp.ok} />

      <h2 className="mb-3 font-semibold">Staff</h2>
      <div className="mb-10 space-y-3">
        {staff.map((s) => { const name = s.displayName ?? s.user.fullName; return (
          <details key={s.id} className="rounded border border-tp-line bg-white p-4">
            <summary className="cursor-pointer font-medium">{name} <span className="ml-2 text-xs font-normal text-tp-muted">{s.user.email} · {s._count.articles} stories · {s.isPublicProfile ? "public page" : "private"}</span></summary>
            <div className="mt-4 space-y-4">
              <AuthorPhoto kind="staff" id={s.id} url={s.photoUrl} name={name} />
              <form action={updateStaffProfileAction} className="space-y-3"><input type="hidden" name="id" value={s.id} />
                <label className={lbl}>Public name<input name="name" defaultValue={name} required maxLength={80} className={input} /></label>
                <label className={lbl}>Short bio (shown on the author page)<textarea name="bio" defaultValue={s.publicBio ?? ""} maxLength={400} rows={3} className={input} /></label>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isPublicProfile" defaultChecked={s.isPublicProfile} /> Public author page{s.isPublicProfile && s.slug && <> — <Link href={`/author/${s.slug}`} target="_blank" className="text-tp-green underline">/author/{s.slug}</Link></>}</label>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isFeaturedAuthor" defaultChecked={s.isFeaturedAuthor} /> Show in “Featured authors” on the homepage (needs a public page)</label>
                <button className="rounded bg-tp-green px-4 py-2 text-sm font-semibold text-white">Save</button></form>
            </div>
          </details>); })}
      </div>

      <h2 className="mb-3 font-semibold">Editorial identities</h2>
      <div className="space-y-3">
        {idents.map((i) => (
          <details key={i.id} className="rounded border border-tp-line bg-white p-4">
            <summary className="cursor-pointer font-medium">{i.name} <span className="ml-2 text-xs font-normal text-tp-muted">/author/{i.slug} · {i._count.articles} stories{!i.isActive && " · inactive"}</span></summary>
            <div className="mt-4 space-y-4">
              <AuthorPhoto kind="identity" id={i.id} url={i.photoUrl} name={i.name} />
              <form action={updateIdentityAction} className="space-y-3"><input type="hidden" name="id" value={i.id} />
                <label className={lbl}>Name<input name="name" defaultValue={i.name} required maxLength={80} className={input} /></label>
                <label className={lbl}>Description<textarea name="bio" defaultValue={i.bio ?? ""} maxLength={400} rows={3} className={input} /></label>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={i.isActive} /> Active (selectable as a byline, page visible)</label>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isFeatured" defaultChecked={i.isFeatured} /> Show in “Featured authors” on the homepage</label>
                <div className="flex gap-2"><button className="rounded bg-tp-green px-4 py-2 text-sm font-semibold text-white">Save</button></div></form>
              {i._count.articles === 0 && <form action={deleteIdentityAction}><input type="hidden" name="id" value={i.id} /><button className="rounded border border-tp-line px-3 py-1.5 text-xs text-red-700">Delete identity</button></form>}
            </div>
          </details>))}
      </div>
      <section className="mt-6 max-w-xl rounded border border-tp-line bg-white p-4"><h3 className="mb-2 font-semibold">Add an editorial identity</h3>
        <form action={createIdentityAction} className="space-y-3"><label className={lbl}>Name (e.g. ToriPulse Newsroom)<input name="name" required maxLength={80} className={input} /></label><label className={lbl}>Description (optional)<textarea name="bio" maxLength={400} rows={2} className={input} /></label><button className="rounded bg-tp-green px-4 py-2 text-sm font-semibold text-white">Create</button></form></section>
    </>
  );
}
