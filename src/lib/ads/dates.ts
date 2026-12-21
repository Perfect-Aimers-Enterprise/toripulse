/** Ad campaigns run on whole Lagos calendar days, stored as UTC-midnight DATE values. */
export const lagosToday = () => new Date(`${new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date())}T00:00:00Z`);
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
export const parseDateInput = (s: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? null : d;
};
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
export const fmtDay = (d: Date) => new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeZone: "UTC" }).format(d);
export const naira = (kobo: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 2 }).format(kobo / 100);
/** [aStart, aEnd) overlaps [bStart, bEnd) */
export const overlaps = (aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) => aStart < bEnd && aEnd > bStart;
