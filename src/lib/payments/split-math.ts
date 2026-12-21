// Pure money maths: no database or server-only imports, so it is trivially unit-testable.
export type Share = { id: string; sharePercent: number; priority: number };

/** Splits an amount by whole-percent shares. Rounding remainder goes to the first-priority subaccount, so totals always add up. */
export function computeAllocations(amountKobo: number, shares: Share[]) {
  const sorted = [...shares].sort((a, b) => a.priority - b.priority);
  const out = sorted.map((s) => ({ subaccountId: s.id, sharePercent: s.sharePercent, amountKobo: Math.floor((amountKobo * s.sharePercent) / 100) }));
  const remainder = amountKobo - out.reduce((n, a) => n + a.amountKobo, 0);
  if (out.length && remainder > 0) out[0].amountKobo += remainder;
  return out;
}

export function validateShares(shares: { sharePercent: number }[]): string | null {
  if (shares.length === 0) return null; // no split: everything settles to the main Paystack account
  if (shares.some((s) => !Number.isInteger(s.sharePercent) || s.sharePercent < 1 || s.sharePercent > 100)) return "Each share must be a whole number from 1 to 100.";
  const total = shares.reduce((n, s) => n + s.sharePercent, 0);
  return total === 100 ? null : `Active shares total ${total}%; they must total exactly 100%.`;
}

