import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { CampaignForm } from "@/components/admin/CampaignForm";
import { audienceCounts } from "@/lib/admin/newsletter-data";

export const metadata = { title: "Edit newsletter" };
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function EditCampaign({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("newsletter.manage");
  const c = await db.newsletterCampaign.findUnique({ where: { id: (await params).id } });
  if (!c) notFound();
  const { topics, counts } = await audienceCounts();
  if (!["DRAFT", "SCHEDULED"].includes(c.status)) {
    return (<><h1 className="mb-2 text-2xl font-bold">{c.subject}</h1><p className="mb-4 text-sm text-tp-muted">Status: {c.status}. Sent campaigns can't be edited.</p><div className="rounded border border-tp-line bg-white p-5" dangerouslySetInnerHTML={{ __html: c.contentHtml }} /></>);
  }
  return (<><h1 className="mb-6 text-2xl font-bold">Edit newsletter</h1><CampaignForm topics={topics} counts={counts} campaign={{ id: c.id, subject: c.subject, segment: c.segment, contentHtml: c.contentHtml, scheduledFor: c.scheduledFor?.toISOString() ?? null, status: c.status }} /></>);
}
