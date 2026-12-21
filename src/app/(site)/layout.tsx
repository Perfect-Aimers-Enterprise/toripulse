import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { AdSlot } from "@/components/ads/AdSlot";
import { MeProvider } from "@/components/site/MeProvider";
import { PageviewBeacon } from "@/components/site/PageviewBeacon";
import { NewsletterPopup } from "@/components/site/NewsletterPopup";
import { getPopupSettings } from "@/lib/settings";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const popup = await getPopupSettings();
  return (<MeProvider><Header /><main className="mx-auto max-w-7xl px-4 pt-6">{children}<AdSlot code="FOOTER_BANNER" className="mt-12" /></main><Footer /><NewsletterPopup {...popup} /><PageviewBeacon /></MeProvider>);
}
