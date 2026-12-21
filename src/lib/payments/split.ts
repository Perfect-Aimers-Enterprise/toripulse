import "server-only";

import { db } from "@/lib/db";
import { createSplit, fetchSubaccount } from "@/lib/payments/paystack";

export * from "@/lib/payments/split-math";
import { validateShares } from "@/lib/payments/split-math";

export const getCurrentSplit = () => db.splitConfigVersion.findFirst({ where: { isCurrent: true } });

/** Whether the saved subaccount settings differ from what Paystack currently has. */
export async function splitIsOutOfSync() {
  const [active, current] = await Promise.all([db.paystackSubaccount.findMany({ where: { isActive: true }, orderBy: { priority: "asc" } }), getCurrentSplit()]);
  const want = JSON.stringify(active.map((a) => [a.subaccountCode, a.sharePercent]).sort());
  const have = JSON.stringify(((current?.snapshot as [string, number][] | undefined) ?? []).slice().sort());
  return { active, current, inSync: want === have };
}

/**
 * Pushes the active configuration to Paystack as a new saved split and makes it current.
 * Old splits are kept (inactive in our table) so past payments still reference what they used.
 */
export async function applySplitConfig(actorId: string): Promise<{ ok: true; splitCode: string | null } | { ok: false; error: string }> {
  const active = await db.paystackSubaccount.findMany({ where: { isActive: true }, orderBy: { priority: "asc" } });
  const problem = validateShares(active);
  if (problem) return { ok: false, error: problem };
  const snapshot = active.map((a) => [a.subaccountCode, a.sharePercent]);

  if (active.length === 0) {
    await db.splitConfigVersion.updateMany({ where: { isCurrent: true }, data: { isCurrent: false } });
    return { ok: true, splitCode: null };
  }
  try {
    for (const a of active) await fetchSubaccount(a.subaccountCode); // each must exist in Paystack
    const split = await createSplit(`ToriPulse ${new Date().toISOString().slice(0, 16)}`, active.map((a) => ({ subaccount: a.subaccountCode, share: a.sharePercent })));
    await db.$transaction([
      db.splitConfigVersion.updateMany({ where: { isCurrent: true }, data: { isCurrent: false } }),
      db.splitConfigVersion.create({ data: { splitCode: split.split_code, snapshot, isCurrent: true, createdById: actorId } }),
    ]);
    return { ok: true, splitCode: split.split_code };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Paystack rejected the split." };
  }
}
