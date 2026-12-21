import Link from "next/link";
import { getSlot, getLiveAd } from "@/lib/ads/serving";
import { optimizedUrl } from "@/lib/images";
import { AdImpression } from "./AdImpression";
import { AdSenseUnit } from "./AdSenseUnit";

const label = "mb-1 block text-center text-[10px] font-medium uppercase tracking-widest text-tp-muted";

function HouseAd({ code, w, h }: { code: string; w: number; h: number }) {
  return (
    <Link href={`/advertise/book?slot=${code}`} className="flex h-full w-full flex-col items-center justify-center rounded border border-dashed border-tp-line bg-gray-50 text-center text-xs text-tp-muted hover:border-tp-green hover:text-tp-green">
      <span className="font-semibold">Advertise here</span><span>{w} × {h}</span>
    </Link>
  );
}

/**
 * One advertising position. Order of preference: a paid, approved direct ad running today;
 * then Google AdSense (only if enabled for this slot and the visitor consented); then an
 * "Advertise here" prompt. Space is always reserved, so ads never shift the page.
 */
export async function AdSlot({ code, className = "" }: { code: string; className?: string }) {
  const slot = await getSlot(code);
  if (!slot) return null;
  const ad = await getLiveAd(code);
  const box = { maxWidth: slot.width, aspectRatio: `${slot.width} / ${slot.height}` };
  const publisher = process.env.GOOGLE_ADSENSE_PUBLISHER_ID;

  if (ad) {
    return (
      <aside aria-label="Advertisement" className={`mx-auto w-full ${className}`} style={{ maxWidth: slot.width }}>
        <span className={label}>Advertisement</span>
        <a href={`/api/ads/click/${ad.id}`} target="_blank" rel="sponsored nofollow noopener" style={box} className="block overflow-hidden rounded">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={optimizedUrl(ad.imageUrl, slot.width * 2)} alt={ad.title} width={slot.width} height={slot.height} loading="lazy" className="h-full w-full object-cover" />
        </a>
        <AdImpression id={ad.id} />
      </aside>
    );
  }
  const fallback = slot.isAvailable ? <HouseAd code={code} w={slot.width} h={slot.height} /> : null;
  if (slot.adsenseEnabled && slot.adsenseSlotId && publisher && /^(ca-)?pub-\d+$/.test(publisher)) {
    return (
      <aside aria-label="Advertisement" className={`mx-auto w-full ${className}`} style={{ maxWidth: slot.width }}>
        <span className={label}>Advertisement</span>
        <div style={{ minHeight: Math.min(slot.height, 280) }}><AdSenseUnit client={publisher.replace(/^(ca-)?/, "ca-")} slot={slot.adsenseSlotId} fallback={fallback && <div style={box}>{fallback}</div>} /></div>
      </aside>
    );
  }
  if (!fallback) return null;
  return <aside aria-label="Advertising space" className={`mx-auto w-full ${className}`} style={{ maxWidth: slot.width }}><div style={box}>{fallback}</div></aside>;
}
