import { requirePermission } from "@/lib/auth/session";
import { CampaignForm } from "@/components/admin/CampaignForm";
import { audienceCounts } from "@/lib/admin/newsletter-data";

export const metadata = { title: "New newsletter" };
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function NewCampaign() {
  await requirePermission("newsletter.manage");
  const { topics, counts } = await audienceCounts();
  return (<><h1 className="mb-6 text-2xl font-bold">New newsletter</h1><CampaignForm topics={topics} counts={counts} /></>);
}
