import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { ProfileForm } from "@/components/account/AccountForms";
import { setNewsletterAction } from "@/lib/account/actions";

export const metadata = { title: "My account" };
export const dynamic = "force-dynamic";

export default async function Account({ searchParams }: { searchParams: Promise<{ newsletter?: string }> }) {
  const u = (await getSessionUser())!;
  const [user, sub, sp] = await Promise.all([db.user.findUnique({ where: { id: u.id } }), db.newsletterSubscriber.findUnique({ where: { email: u.email.toLowerCase() } }), searchParams]);
  const active = sub?.status === "ACTIVE";
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <section className="rounded border border-tp-line bg-white p-5"><h2 className="mb-3 font-semibold">Profile</h2><ProfileForm fullName={user!.fullName} bio={user!.bio ?? ""} email={user!.email} /></section>
      <section className="rounded border border-tp-line bg-white p-5"><h2 className="mb-1 font-semibold">Newsletter</h2>
        {sp.newsletter && <p role="status" className="mb-2 text-sm text-tp-green-dark">{sp.newsletter === "on" ? "You're subscribed." : "You've been unsubscribed."}</p>}
        <p className="mb-3 text-sm text-tp-muted">{active ? `You're subscribed with ${u.email}.` : sub?.status === "UNSUBSCRIBED" ? "You're currently unsubscribed." : sub?.status === "PENDING" ? "Your subscription is awaiting email confirmation." : "Get the day's top stories by email."}</p>
        <form action={setNewsletterAction}><input type="hidden" name="subscribe" value={active ? "0" : "1"} /><button className={`rounded px-5 py-2.5 text-sm font-semibold ${active ? "border border-tp-line" : "bg-tp-green text-white"}`}>{active ? "Unsubscribe" : "Subscribe to the newsletter"}</button></form>
        {!active && <p className="mt-2 text-xs text-tp-muted">By subscribing you agree to receive ToriPulse emails. You can unsubscribe at any time.</p>}</section>
    </div>
  );
}
