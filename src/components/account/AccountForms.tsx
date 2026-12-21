"use client";
import { useActionState } from "react";
import { updateProfileAction, changePasswordAction, savePrefsAction, deleteAccountAction } from "@/lib/account/actions";
import type { FormState } from "@/lib/auth/actions";

const f = "mt-1 w-full rounded border border-tp-line px-3 py-2.5 outline-none focus:border-tp-green focus:ring-2 focus:ring-tp-green/20";
const Msg = ({ s }: { s: FormState }) => (<>{s?.error && <p role="alert" className="text-sm text-red-700">{s.error}</p>}{s?.message && <p role="status" className="text-sm text-tp-green-dark">{s.message}</p>}</>);
const Btn = ({ pending, children, danger }: { pending: boolean; children: React.ReactNode; danger?: boolean }) => (
  <button disabled={pending} className={`rounded px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${danger ? "bg-red-700" : "bg-tp-green hover:bg-tp-green-dark"}`}>{pending ? "Saving…" : children}</button>
);

export function ProfileForm({ fullName, bio, email }: { fullName: string; bio: string; email: string }) {
  const [s, a, p] = useActionState(updateProfileAction, undefined);
  return (<form action={a} className="space-y-3">
    <label className="block text-sm font-medium">Full name<input name="fullName" defaultValue={fullName} required maxLength={80} className={f} /></label>
    <label className="block text-sm font-medium">Email<input value={email} disabled className={`${f} bg-gray-50 text-tp-muted`} /></label>
    <label className="block text-sm font-medium">Short bio (optional)<textarea name="bio" defaultValue={bio} maxLength={300} rows={3} className={f} /></label>
    <Msg s={s} /><Btn pending={p}>Save profile</Btn></form>);
}

export function PasswordForm() {
  const [s, a, p] = useActionState(changePasswordAction, undefined);
  return (<form action={a} className="space-y-3">
    <label className="block text-sm font-medium">Current password<input name="current" type="password" required autoComplete="current-password" className={f} /></label>
    <label className="block text-sm font-medium">New password (10+ characters, upper, lower, number)<input name="next" type="password" required autoComplete="new-password" className={f} /></label>
    <Msg s={s} /><Btn pending={p}>Change password</Btn></form>);
}

export function PrefsForm({ inSiteNewArticles, announcements, commentReplies }: { inSiteNewArticles: boolean; announcements: boolean; commentReplies: boolean }) {
  const [s, a, p] = useActionState(savePrefsAction, undefined);
  return (<form action={a} className="space-y-2">
    <label className="flex items-center gap-2"><input type="checkbox" name="inSiteNewArticles" defaultChecked={inSiteNewArticles} /> New stories</label>
    <label className="flex items-center gap-2"><input type="checkbox" name="announcements" defaultChecked={announcements} /> Editorial announcements</label>
    <label className="flex items-center gap-2"><input type="checkbox" name="commentReplies" defaultChecked={commentReplies} /> Replies to my comments</label>
    <Msg s={s} /><Btn pending={p}>Save preferences</Btn></form>);
}

export function DeleteForm() {
  const [s, a, p] = useActionState(deleteAccountAction, undefined);
  return (<form action={a} className="space-y-3">
    <p className="text-sm">This permanently deletes your account, likes, notifications and newsletter subscription. Comments you posted stay on the site but show as <strong>Anonymous</strong>. This can't be undone.</p>
    <label className="block text-sm font-medium">Confirm with your password<input name="password" type="password" required autoComplete="current-password" className={f} /></label>
    <Msg s={s} /><Btn pending={p} danger>Delete my account</Btn></form>);
}
