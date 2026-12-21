import { ContactForm } from "@/components/site/ContactForm";
import { getCompany } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Contact ToriPulse", description: "Get in touch with ToriPulse for editorial, business and advertising enquiries.", alternates: { canonical: "/contact" } };

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const [c, { topic }] = await Promise.all([getCompany(), searchParams]);
  const topics = ["GENERAL", "EDITORIAL", "ADVERTISING", "BUSINESS"];
  const social = Object.entries(c.social).filter(([, v]) => v);
  return (
    <div className="mx-auto grid max-w-5xl gap-10 md:grid-cols-[2fr_1fr]">
      <div><h1 className="mb-2 text-4xl font-extrabold">Contact us</h1><p className="mb-6 text-tp-muted">Editorial, business or advertising — we read every message.</p><ContactForm defaultTopic={topic && topics.includes(topic.toUpperCase()) ? topic.toUpperCase() : "GENERAL"} /></div>
      <aside className="space-y-4 text-sm">
        {(c.email || c.phone || c.address) && <div><h2 className="mb-1 font-bold">{c.legalName}</h2>{c.email && <p><a className="text-tp-green" href={`mailto:${c.email}`}>{c.email}</a></p>}{c.phone && <p>{c.phone}</p>}{c.address && <p className="whitespace-pre-line">{c.address}</p>}</div>}
        {social.length > 0 && <div><h2 className="mb-1 font-bold">Follow us</h2><ul className="space-y-1">{social.map(([k, v]) => <li key={k}><a className="capitalize text-tp-green" href={v} target="_blank" rel="noopener noreferrer me">{k === "x" ? "X (Twitter)" : k}</a></li>)}</ul></div>}
      </aside>
    </div>
  );
}
