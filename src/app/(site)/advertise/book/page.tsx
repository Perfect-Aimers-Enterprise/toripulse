import { db } from "@/lib/db";
import { BookingForm } from "@/components/ads/BookingForm";
import { addDays, isoDay, lagosToday } from "@/lib/ads/dates";

export const dynamic = "force-dynamic";
export const metadata = { title: "Book an advertisement", robots: { index: false, follow: true } };

export default async function BookPage({ searchParams }: { searchParams: Promise<{ slot?: string }> }) {
  const [{ slot }, rows] = await Promise.all([searchParams, db.advertisementSlot.findMany({ where: { isAvailable: true, format: { not: "CUSTOM_HTML_DISABLED" } }, orderBy: { priority: "desc" } })]);
  const slots = rows.filter((s) => s.pricePerDayKobo >= 10_000 && s.allowedDurationsDays.length > 0)
    .map((s) => ({ code: s.code, name: s.name, description: s.description, width: s.width, height: s.height, pricePerDayKobo: s.pricePerDayKobo, allowedDurationsDays: [...s.allowedDurationsDays].sort((a, b) => a - b) }));
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-1 text-4xl font-extrabold">Book an advertisement</h1>
      <p className="mb-8 text-tp-muted">Choose a placement, upload your banner and pay securely. The price is calculated automatically.</p>
      <BookingForm slots={slots} initialCode={slot} tomorrow={isoDay(addDays(lagosToday(), 1))} />
    </div>
  );
}
