'use client';

import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { CampaignFormFields } from '@/components/donations/campaign-form-fields';
import { useCreateCampaign } from '@/hooks/use-campaigns';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { toast } from 'sonner';
import { Timestamp } from 'firebase/firestore';
import Link from 'next/link';

export default function NewCampaignPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { data: org } = useOrganizationBySlug(slug);
  const orgId = org?.id ?? '';
  const createCampaign = useCreateCampaign(orgId);

  async function handleCreate(data: { title: string; description: string; goalAmount: number; endDate: string | null; platformFeePayer: 'org' | 'donor'; withdrawalTrigger: 'target_reached' | 'anytime' }) {
    try {
      await createCampaign.mutateAsync({
        title: data.title,
        description: data.description,
        goalAmount: data.goalAmount,
        raisedAmount: 0,
        coverURL: null,
        startDate: Timestamp.now(),
        endDate: data.endDate ? Timestamp.fromDate(new Date(`${data.endDate}T12:00:00Z`)) : null,
        isActive: true,
        createdAt: Timestamp.now(),
        platformFeePayer: data.platformFeePayer,
        withdrawalTrigger: data.withdrawalTrigger,
      });
      toast.success('Campaign created');
      router.push(`/org/${slug}/campaigns`);
    } catch {
      toast.error('Failed to create campaign');
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Link href={`/org/${slug}/campaigns`} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          Back to campaigns
        </Link>
        <PageHeader
          eyebrow="Fundraising"
          title="Create Campaign"
          description="Launch a structured donation appeal with a target amount and schedule."
        />
      </div>

      <div className="max-w-2xl">
        <CampaignFormFields
          plan={org?.subscriptionPlan ?? 'starter'}
          onSubmit={handleCreate}
          onCancel={() => router.push(`/org/${slug}/campaigns`)}
          submitLabel="Create campaign"
          submittingLabel="Creating..."
        />
      </div>
    </div>
  );
}
