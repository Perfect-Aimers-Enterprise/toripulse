"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { logAudit } from "@/lib/admin/audit";
import { fetchSubaccount } from "@/lib/payments/paystack";
import { applySplitConfig } from "@/lib/payments/split";

const PATH = "/admin/payments/split";
function back(kind: "error" | "ok", msg: string): never {
  redirect(`${PATH}?${kind}=${encodeURIComponent(msg)}`);
}
const refresh = () => revalidatePath(PATH);

const schema = z.object({
  label: z.string().trim().min(2).max(80),
  sharePercent: z.coerce.number().int("Shares must be whole percentages (Paystack doesn't accept decimals).").min(1).max(100),
  priority: z.coerce.number().int().min(0).max(100),
});

// Every action here requires payments.configure, which only the Owner can ever hold.
export async function addSubaccountAction(form: FormData) {
  const actor = await requirePermission("payments.configure");
  const code = String(form.get("subaccountCode") ?? "").trim();
  const p = schema.safeParse(Object.fromEntries(form));
  if (!/^ACCT_[A-Za-z0-9]+$/.test(code)) back("error", "Subaccount code looks like ACCT_xxxxxxxx (copy it from your Paystack dashboard).");
  if (!p.success) back("error", p.error.issues[0]?.message ?? "Check the details.");
  if (await db.paystackSubaccount.findUnique({ where: { subaccountCode: code } })) back("error", "That subaccount is already added.");
  try { await fetchSubaccount(code); } catch (e) { back("error", `Paystack couldn't find that subaccount: ${e instanceof Error ? e.message : "unknown error"}`); }
  const s = await db.paystackSubaccount.create({ data: { subaccountCode: code, label: p.data!.label, sharePercent: p.data!.sharePercent, priority: p.data!.priority } });
  await logAudit(actor.id, "payments.subaccount_add", "PaystackSubaccount", s.id, { code, share: p.data!.sharePercent });
  refresh(); back("ok", "Subaccount added. Apply the configuration to start using it.");
}

export async function updateSubaccountAction(form: FormData) {
  const actor = await requirePermission("payments.configure");
  const id = String(form.get("id"));
  const p = schema.safeParse(Object.fromEntries(form));
  if (!p.success) back("error", p.error.issues[0]?.message ?? "Check the details.");
  await db.paystackSubaccount.update({ where: { id }, data: { label: p.data!.label, sharePercent: p.data!.sharePercent, priority: p.data!.priority, isActive: form.get("isActive") === "on" } });
  await logAudit(actor.id, "payments.subaccount_update", "PaystackSubaccount", id, { share: p.data!.sharePercent, active: form.get("isActive") === "on" });
  refresh(); back("ok", "Saved. Apply the configuration to push the change to Paystack.");
}

export async function deleteSubaccountAction(form: FormData) {
  const actor = await requirePermission("payments.configure");
  const id = String(form.get("id"));
  if (await db.paymentAllocation.count({ where: { subaccountId: id } })) back("error", "This subaccount has payment history. Deactivate it instead.");
  await db.paystackSubaccount.delete({ where: { id } });
  await logAudit(actor.id, "payments.subaccount_delete", "PaystackSubaccount", id);
  refresh(); back("ok", "Subaccount removed.");
}

export async function applySplitAction() {
  const actor = await requirePermission("payments.configure");
  const r = await applySplitConfig(actor.id);
  await logAudit(actor.id, r.ok ? "payments.split_apply" : "payments.split_apply_failed", "SplitConfigVersion", undefined, r.ok ? { splitCode: r.splitCode } : { error: r.error });
  refresh();
  if (!r.ok) back("error", r.error);
  back("ok", r.splitCode ? `Split applied (${r.splitCode}). New payments will use it.` : "No active subaccounts: payments settle to your main Paystack account.");
}
