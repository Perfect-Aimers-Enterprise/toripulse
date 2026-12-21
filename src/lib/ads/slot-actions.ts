"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { logAudit } from "@/lib/admin/audit";

function back(kind: "error" | "ok", msg: string): never {
  redirect(`/admin/ad-slots?${kind}=${encodeURIComponent(msg)}`);
}

const base = z.object({
  name: z.string().trim().min(3).max(80),
  description: z.string().trim().max(300).optional(),
  width: z.coerce.number().int().min(50).max(2000),
  height: z.coerce.number().int().min(30).max(2000),
  priceNaira: z.coerce.number().min(0).max(100_000_000),
  durations: z.string().transform((s) => [...new Set(s.split(",").map((x) => Number(x.trim())).filter((n) => Number.isInteger(n) && n >= 1 && n <= 365))].sort((a, b) => a - b)),
  priority: z.coerce.number().int().min(0).max(100),
  adsenseSlotId: z.string().trim().regex(/^\d{5,20}$/, "AdSense slot IDs are numeric.").optional().or(z.literal("")),
});

function parse(form: FormData) {
  const p = base.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Check the slot details." } as const;
  if (p.data.durations.length === 0 || p.data.durations.length > 8) return { error: "Enter 1–8 booking durations in days, comma separated (e.g. 7,14,30)." } as const;
  const adsense = form.get("adsenseEnabled") === "on";
  if (adsense && !p.data.adsenseSlotId) return { error: "Enter the AdSense ad unit (slot) ID to enable AdSense for this placement." } as const;
  return { data: { name: p.data.name, description: p.data.description || null, width: p.data.width, height: p.data.height, pricePerDayKobo: Math.round(p.data.priceNaira * 100), allowedDurationsDays: p.data.durations, priority: p.data.priority, isAvailable: form.get("isAvailable") === "on", adsenseEnabled: adsense, adsenseSlotId: p.data.adsenseSlotId || null } } as const;
}

export async function createSlotAction(form: FormData) {
  const actor = await requirePermission("ads.slots.manage");
  const code = String(form.get("code") ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9_]{3,40}$/.test(code)) back("error", "Slot ID must be 3–40 characters: letters, numbers and underscores.");
  if (await db.advertisementSlot.findUnique({ where: { code } })) back("error", "A slot with that ID already exists.");
  const r = parse(form);
  if (r.error) back("error", r.error);
  const s = await db.advertisementSlot.create({ data: { code, ...r.data! } });
  await logAudit(actor.id, "ads.slot_create", "AdvertisementSlot", s.id);
  revalidatePath("/admin/ad-slots"); revalidatePath("/advertise"); back("ok", "Slot created.");
}

export async function updateSlotAction(form: FormData) {
  const actor = await requirePermission("ads.slots.manage");
  const id = String(form.get("id"));
  const r = parse(form);
  if (r.error) back("error", r.error);
  const before = await db.advertisementSlot.findUnique({ where: { id }, select: { pricePerDayKobo: true } });
  await db.advertisementSlot.update({ where: { id }, data: r.data! }); // slot code is immutable: it appears in page templates
  await logAudit(actor.id, "ads.slot_update", "AdvertisementSlot", id, { oldPriceKobo: before?.pricePerDayKobo, newPriceKobo: r.data!.pricePerDayKobo });
  revalidatePath("/admin/ad-slots"); revalidatePath("/advertise"); revalidatePath("/", "layout"); back("ok", "Slot saved. Existing bookings keep the price they paid.");
}

export async function deleteSlotAction(form: FormData) {
  const actor = await requirePermission("ads.slots.manage");
  const id = String(form.get("id"));
  if (await db.advertisementBooking.count({ where: { slotId: id } })) back("error", "This slot has bookings. Mark it unavailable instead.");
  await db.advertisementSlot.delete({ where: { id } });
  await logAudit(actor.id, "ads.slot_delete", "AdvertisementSlot", id);
  revalidatePath("/admin/ad-slots"); back("ok", "Slot deleted.");
}
