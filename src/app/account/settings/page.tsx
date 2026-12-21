import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { PrefsForm, PasswordForm, DeleteForm } from "@/components/account/AccountForms";

export const metadata = { title: "Account settings" };
export const dynamic = "force-dynamic";

export default async function Settings() {
  const u = (await getSessionUser())!;
  const p = await db.notificationPreference.findUnique({ where: { userId: u.id } });
  const card = "rounded border border-tp-line bg-white p-5";
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <section className={card}><h2 className="mb-1 font-semibold">Notifications</h2><p className="mb-3 text-sm text-tp-muted">Choose what appears in your notification centre. Email is controlled by your newsletter subscription on the Profile tab.</p>
        <PrefsForm inSiteNewArticles={p?.inSiteNewArticles ?? true} announcements={p?.announcements ?? true} commentReplies={p?.commentReplies ?? true} /></section>
      <section className={card}><h2 className="mb-3 font-semibold">Change password</h2><PasswordForm /></section>
      <section className={`${card} border-red-200 md:col-span-2`}><h2 className="mb-3 font-semibold text-red-800">Delete account</h2><DeleteForm /></section>
    </div>
  );
}
