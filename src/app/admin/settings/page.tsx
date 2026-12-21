import { requirePermission } from "@/lib/auth/session";
import { getCompany } from "@/lib/settings";
import { Flash } from "@/components/Flash";
import { saveCompanyAction } from "@/lib/admin/company-actions";

export const metadata = { title: "Company settings" };
export const dynamic = "force-dynamic";
const input = "w-full rounded border border-tp-line px-3 py-2 text-sm";
const lbl = "block text-sm font-medium";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requirePermission("company.manage");
  const [c, { error, ok }] = await Promise.all([getCompany(), searchParams]);
  return (
    <>
      <h1 className="mb-2 text-2xl font-bold">Company settings</h1>
      <p className="mb-6 text-sm text-tp-muted">Shown on the Contact page, in legal pages and in the footer. Leave a field empty to hide it.</p>
      <Flash error={error} ok={ok} />
      <form action={saveCompanyAction} className="max-w-2xl space-y-4 rounded border border-tp-line bg-white p-5">
        <label className={lbl}>Legal company name<input name="legalName" defaultValue={c.legalName} required className={input} /></label>
        <label className={lbl}>Official email (contact form messages are forwarded here)<input name="email" type="email" defaultValue={c.email} className={input} /></label>
        <div className="grid gap-4 sm:grid-cols-2"><label className={lbl}>Phone<input name="phone" defaultValue={c.phone} className={input} /></label><label className={lbl}>Registration number (e.g. RC)<input name="registrationNumber" defaultValue={c.registrationNumber} className={input} /></label></div>
        <label className={lbl}>Address<textarea name="address" defaultValue={c.address} rows={3} className={input} /></label>
        <fieldset className="grid gap-4 sm:grid-cols-2"><legend className="mb-1 text-sm font-semibold">Social links (full URLs)</legend>
          {(["x", "facebook", "instagram", "youtube", "tiktok"] as const).map((k) => <label key={k} className={`${lbl} capitalize`}>{k === "x" ? "X (Twitter)" : k}<input name={k} type="url" defaultValue={c.social[k]} placeholder="https://" className={input} /></label>)}
        </fieldset>
        <button className="rounded bg-tp-green px-5 py-2 text-sm font-semibold text-white">Save</button>
      </form>
    </>
  );
}
