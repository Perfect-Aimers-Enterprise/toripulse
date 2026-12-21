import Link from "next/link";
import { db } from "@/lib/db";
import { buildSafe } from "@/lib/build-safe";

export const revalidate = 300;
export const metadata = { title: "Advertise with ToriPulse", description: "Reach Nigerian readers with banner advertising on ToriPulse. See available placements, sizes and prices.", alternates: { canonical: "/advertise" } };

const naira = (kobo: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(kobo / 100);

export default async function AdvertisePage() {
  const slots = await buildSafe(() => db.advertisementSlot.findMany({ orderBy: { priority: "desc" } }), []);
  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="mb-2 text-4xl font-extrabold">Advertise with ToriPulse</h1>
      <p className="mb-8 text-tp-muted">Place your brand in front of engaged Nigerian readers. Every advertisement is reviewed before it goes live, and ads are always kept clear of the reading experience.</p>
      <div className="overflow-x-auto rounded border border-tp-line">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-tp-muted"><tr><th className="p-3">Placement</th><th className="p-3">Size (px)</th><th className="p-3">Price / day</th><th className="p-3"></th></tr></thead>
          <tbody>{slots.map((s) => (
            <tr key={s.id} className="border-t border-tp-line"><td className="p-3 font-medium">{s.name}{s.description && <div className="text-xs font-normal text-tp-muted">{s.description}</div>}</td><td className="p-3">{s.width} × {s.height}</td><td className="p-3">{naira(s.pricePerDayKobo)}</td><td className="p-3">{s.isAvailable && s.pricePerDayKobo >= 10000 ? <Link href={`/advertise/book?slot=${s.code}`} className="rounded bg-tp-green px-3 py-1.5 text-xs font-semibold text-white">Book</Link> : <span className="text-tp-muted">Unavailable</span>}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <p className="mt-6">Ready to advertise or need a custom package? <Link href="/contact?topic=ADVERTISING" className="font-semibold text-tp-green underline">Contact our advertising team</Link>. You can also book and pay online using the buttons above.</p>
    </div>
  );
}
