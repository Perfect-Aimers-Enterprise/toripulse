import type { Metadata, Viewport } from "next";
import "./globals.css";
import { BRAND } from "@/lib/brand";
import { LOGO } from "@/lib/brand-assets";
import { ConsentManager } from "@/components/consent/ConsentManager";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: { default: `${BRAND.name} — ${BRAND.tagline}`, template: `%s | ${BRAND.name}` },
  description: BRAND.description,
  openGraph: { siteName: BRAND.name, type: "website", locale: "en_NG", images: [{ url: LOGO.og, width: 1200, height: 630, alt: `${BRAND.name} — ${BRAND.tagline}` }] },
  twitter: { card: "summary_large_image", images: [LOGO.og] },
  verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
};

export const viewport: Viewport = { themeColor: "#075B2A" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-NG">
      <body>
        {children}
        <ConsentManager gaId={process.env.GOOGLE_ANALYTICS_ID} adsensePublisherId={process.env.GOOGLE_ADSENSE_PUBLISHER_ID} />
      </body>
    </html>
  );
}
