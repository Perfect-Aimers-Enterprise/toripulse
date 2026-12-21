import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { Flash } from "@/components/Flash";
import { PERMISSIONS, OWNER_ONLY } from "@/lib/permissions";
import { createRoleAction, updateRolePermissionsAction, deleteRoleAction } from "@/lib/admin/staff-actions";

export const metadata = { title: "Roles & permissions" };
export const dynamic = "force-dynamic";

const btn = "rounded border border-tp-line px-3 py-1.5 text-xs font-medium hover:bg-gray-50";

function PermissionBoxes({ held, actorHas, checked = [] }: { held: boolean; actorHas: (k: string) => boolean; checked?: string[] }) {
  return (
    <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
      {Object.entries(PERMISSIONS).map(([k, d]) => {
        const disabled = !held || OWNER_ONLY.includes(k as never) || !actorHas(k);
        return (
          <label key={k} className={`flex items-start gap-2 text-sm ${disabled ? "opacity-50" : ""}`}>
            <input type="checkbox" name="perm" value={k} defaultChecked={checked.includes(k)} disabled={disabled} className="mt-1" />
            <span><span className="font-mono text-xs">{k}</span><span className="block text-xs text-tp-muted">{d}</span></span>
          </label>
        );
      })}
    </div>
  );
}

export default async function RolesPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const me = await requirePermission("roles.manage");
  const { error, ok } = await searchParams;
  const roles = await db.role.findMany({ include: { permissions: { include: { permission: true } }, _count: { select: { users: true } } }, orderBy: [{ isSystem: "desc" }, { name: "asc" }] });
  const actorHas = (k: string) => me.isOwner || me.permissions.has(k);

  return (
    <>
      <h1 className="mb-2 text-2xl font-bold">Roles &amp; permissions</h1>
      <p className="mb-6 text-sm text-tp-muted">Permissions are checked on the server for every admin action. You can only grant permissions you hold. Payment configuration and CEO appointment stay Owner-only.</p>
      <Flash error={error} ok={ok} />

      <section className="mb-8 rounded border border-tp-line bg-white p-4">
        <h2 className="mb-3 font-semibold">Create custom role</h2>
        <form action={createRoleAction} className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <input name="name" required placeholder="Role name" className="rounded border border-tp-line px-2.5 py-2 text-sm" />
            <input name="description" placeholder="Description (optional)" className="rounded border border-tp-line px-2.5 py-2 text-sm" />
          </div>
          <PermissionBoxes held actorHas={actorHas} />
          <button className="rounded bg-tp-green px-4 py-2 text-sm font-semibold text-white">Create role</button>
        </form>
      </section>

      <div className="space-y-4">
        {roles.map((r) => {
          const checked = r.permissions.map((rp) => rp.permission.key);
          const editable = r.key !== "OWNER";
          return (
            <details key={r.id} className="rounded border border-tp-line bg-white p-4">
              <summary className="cursor-pointer font-semibold">
                {r.name} <span className="ml-2 text-xs font-normal text-tp-muted">{r._count.users} staff · {checked.length} permissions{r.isSystem ? " · system" : ""}</span>
              </summary>
              <form action={updateRolePermissionsAction} className="mt-4 space-y-3">
                <input type="hidden" name="roleId" value={r.id} />
                <PermissionBoxes held={editable} actorHas={actorHas} checked={checked} />
                {editable ? <button className={btn}>Save permissions</button> : <p className="text-xs text-tp-muted">The Owner role always holds every permission and cannot be edited.</p>}
              </form>
              {!r.isSystem && (
                <form action={deleteRoleAction} className="mt-3"><input type="hidden" name="roleId" value={r.id} /><button className={`${btn} text-red-700`}>Delete role</button></form>
              )}
            </details>
          );
        })}
      </div>
    </>
  );
}
