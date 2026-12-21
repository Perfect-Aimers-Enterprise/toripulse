import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { Flash } from "@/components/Flash";
import { createStaffAction, changeStaffRoleAction, setStaffSuspendedAction, removeStaffAction, appointCeoAction, removeCeoAction } from "@/lib/admin/staff-actions";

export const metadata = { title: "Staff" };
export const dynamic = "force-dynamic";

const input = "w-full rounded border border-tp-line px-2.5 py-2 text-sm";
const btn = "rounded border border-tp-line px-2.5 py-1 text-xs font-medium hover:bg-gray-50";

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const me = await requirePermission("staff.view");
  const { error, ok } = await searchParams;
  const canManage = me.isOwner || me.permissions.has("staff.manage");
  const [staff, roles] = await Promise.all([
    db.user.findMany({ where: { staffProfile: { isNot: null } }, include: { role: true, staffProfile: true }, orderBy: { createdAt: "asc" } }),
    db.role.findMany({ where: { key: { notIn: ["OWNER", "CEO"] } }, orderBy: { name: "asc" } }),
  ]);
  const ceo = staff.find((s) => s.role?.key === "CEO");

  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">Staff</h1>
      <Flash error={error} ok={ok} />

      {me.isOwner && (
        <section className="mb-8 rounded border border-tp-line bg-white p-4">
          <h2 className="mb-2 font-semibold">Chief Executive Officer</h2>
          <p className="mb-3 text-sm text-tp-muted">Current CEO: {ceo ? ceo.fullName : "None appointed"}. Only the Owner can appoint or remove the CEO.</p>
          <form action={appointCeoAction} className="flex flex-wrap gap-2">
            <select name="userId" required className={`${input} max-w-xs`}>
              <option value="">Select active staff member…</option>
              {staff.filter((s) => !s.isOwner && s.status === "ACTIVE" && s.role?.key !== "CEO").map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
            </select>
            <button className="rounded bg-tp-green px-3 py-2 text-sm font-semibold text-white">Appoint as CEO</button>
          </form>
          {ceo && <form action={removeCeoAction} className="mt-2"><button className={btn}>Remove current CEO</button></form>}
        </section>
      )}

      {canManage && (
        <section className="mb-8 rounded border border-tp-line bg-white p-4">
          <h2 className="mb-3 font-semibold">Add staff member</h2>
          <form action={createStaffAction} className="grid gap-3 md:grid-cols-5">
            <input name="fullName" required placeholder="Full name" className={input} />
            <input name="email" type="email" required placeholder="Email" className={input} />
            <input name="jobTitle" required placeholder="Job title" className={input} />
            <select name="roleId" required className={input}>
              <option value="">Role…</option>
              {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
            <button className="rounded bg-tp-green px-3 py-2 text-sm font-semibold text-white">Send invitation</button>
          </form>
          <p className="mt-2 text-xs text-tp-muted">The new staff member receives an email to set their own password. There is no public staff registration.</p>
        </section>
      )}

      <div className="overflow-x-auto rounded border border-tp-line bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-tp-line bg-gray-50 text-xs uppercase text-tp-muted">
            <tr><th className="p-3">Name</th><th className="p-3">Title</th><th className="p-3">Role</th><th className="p-3">Status</th>{canManage && <th className="p-3">Actions</th>}</tr>
          </thead>
          <tbody>
            {staff.map((s) => {
              const locked = s.isOwner || s.id === me.id || s.role?.key === "CEO";
              const suspended = !!s.staffProfile?.suspendedAt;
              return (
                <tr key={s.id} className="border-b border-tp-line last:border-0 align-top">
                  <td className="p-3"><div className="font-medium">{s.fullName}</div><div className="text-xs text-tp-muted">{s.email}</div></td>
                  <td className="p-3">{s.staffProfile?.jobTitle}</td>
                  <td className="p-3">
                    {canManage && !locked ? (
                      <form action={changeStaffRoleAction} className="flex gap-1">
                        <input type="hidden" name="userId" value={s.id} />
                        <select name="roleId" defaultValue={s.roleId ?? ""} className="rounded border border-tp-line px-1.5 py-1 text-xs">
                          {!s.roleId && <option value="">No role</option>}
                          {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                        </select>
                        <button className={btn}>Save</button>
                      </form>
                    ) : (s.role?.name ?? "—")}
                  </td>
                  <td className="p-3">{suspended ? "Suspended" : s.status === "ACTIVE" ? "Active" : "Invited"}</td>
                  {canManage && (
                    <td className="p-3">
                      {s.isOwner || s.id === me.id ? <span className="text-xs text-tp-muted">—</span> : (
                        <div className="flex gap-1">
                          <form action={setStaffSuspendedAction}><input type="hidden" name="userId" value={s.id} /><input type="hidden" name="suspend" value={suspended ? "0" : "1"} /><button className={btn}>{suspended ? "Reinstate" : "Suspend"}</button></form>
                          <form action={removeStaffAction}><input type="hidden" name="userId" value={s.id} /><button className={`${btn} text-red-700`}>Remove access</button></form>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
