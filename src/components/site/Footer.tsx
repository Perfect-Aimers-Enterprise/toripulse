import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { getNavCategories } from "@/lib/content/queries";
import { getCompany } from "@/lib/settings";
import { NewsletterForm } from "./NewsletterForm";
import { Logo } from "@/components/brand/Logo";
import { CookieSettingsButton } from "@/components/consent/CookieSettingsButton";

export async function Footer() {
  const [cats, company] = await Promise.all([getNavCategories(), getCompany()]);
  const social = Object.entries(company.social).filter(([, v]) => v);
  return (
    <footer className="mt-16 bg-tp-ink text-gray-300">
      <div className="border-b border-white/10"><div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 md:flex-row md:items-center md:justify-between"><div><p className="font-bold text-white">Get ToriPulse in your inbox</p><p className="text-sm">Daily stories that move people.</p></div><div className="w-full md:max-w-md"><NewsletterForm source="footer" dark /></div></div></div>
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 md:grid-cols-4">
        <div><Logo variant="light" height={44} className="h-10" /><p className="mt-2 text-sm text-tp-lime">{BRAND.tagline}</p><p className="mt-3 max-w-sm text-sm">{BRAND.description}</p></div>
        <div><p className="mb-3 text-sm font-bold uppercase tracking-wide text-white">Sections</p><ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">{cats.map((c) => <li key={c.id}><Link href={`/category/${c.slug}`} className="hover:text-white">{c.name}</Link></li>)}</ul></div>
        <div><p className="mb-3 text-sm font-bold uppercase tracking-wide text-white">Company</p>
          <ul className="space-y-1.5 text-sm">
            {[["/about", "About ToriPulse"], ["/contact", "Contact us"], ["/advertise", "Advertise with us"], ["/editorial-policy", "Editorial policy"], ["/corrections-policy", "Corrections policy"], ["/privacy", "Privacy policy"], ["/terms", "Terms and conditions"], ["/cookies", "Cookie policy"]].map(([h, l]) => <li key={h}><Link href={h} className="hover:text-white">{l}</Link></li>)}
            <li><CookieSettingsButton /></li>
          </ul>
          {social.length > 0 && <p className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-sm">{social.map(([k, v]) => <a key={k} href={v} target="_blank" rel="noopener noreferrer me" className="capitalize hover:text-white">{k === "x" ? "X" : k}</a>)}</p>}
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs">{BRAND.copyright()}{company.registrationNumber && ` · ${company.legalName}, ${company.registrationNumber}`}</div>
    </footer>
  );
}
