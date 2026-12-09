'use client';

import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader } from '@/components/shared/page-header';
import { QueryErrorBanner } from '@/components/shared/query-error-banner';
import { CampaignFormFields } from '@/components/donations/campaign-form-fields';
import { useCampaign, useUpdateCampaign } from '@/hooks/use-campaigns';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { toast } from 'sonner';
import { Timestamp } from 'firebase/firestore';
import Link from 'next/link';

export default function EditCampaignPage() {
  const { slug, campaignId } = useParams<{ slug: string; campaignId: string }>();
  const router = useRouter();
  const { data: org } = useOrganizationBySlug(slug);
  const orgId = org?.id ?? '';
  const { data: campaign, isLoading, isError, refetch } = useCampaign(orgId, campaignId);
  const updateCampaign = useUpdateCampaign(orgId);

  async function handleUpdate(data: { title: string; description: string; goalAmount: number; endDate: string | null; platformFeePayer: 'org' | 'donor'; withdrawalTrigger: 'target_reached' | 'anytime' }) {
    try {
      await updateCampaign.mutateAsync({
        campaignId,
        data: {
          title: data.title,
          description: data.description,
          goalAmount: data.goalAmount,
          endDate: data.endDate ? Timestamp.fromDate(new Date(`${data.endDate}T12:00:00Z`)) : null,
          platformFeePayer: data.platformFeePayer,
          withdrawalTrigger: data.withdrawalTrigger,
        },
      });
      toast.success('Campaign updated');
      router.push(`/org/${slug}/campaigns`);
    } catch {
      toast.error('Failed to update campaign');
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="space-y-4 max-w-lg">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-48 w-full" />
          <div className="grid grid-cols-2 gap-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-10 w-32 ml-auto" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-6">
        <Link href={`/org/${slug}/campaigns`} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          Back to campaigns
        </Link>
        <QueryErrorBanner
          message="Unable to load campaign details. Please retry."
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="space-y-6">
        <Link href={`/org/${slug}/campaigns`} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          Back to campaigns
        </Link>
        <div className="py-12 text-center">
          <h2 className="font-display text-xl font-semibold">Campaign not found</h2>
          <p className="mt-2 text-sm text-muted-foreground">This campaign doesn&apos;t exist or was deleted.</p>
        </div>
      </div>
    );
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
          title="Edit Campaign"
          description="Modify campaign target, deadline, or payout settings."
        />
      </div>

      <div className="max-w-2xl">
        <CampaignFormFields
          plan={org?.subscriptionPlan ?? 'starter'}
          defaultValues={{
            title: campaign.title,
            description: campaign.description,
            goalAmount: campaign.goalAmount,
            endDate: campaign.endDate?.toDate ? campaign.endDate.toDate().toISOString().split('T')[0] : '',
            platformFeePayer: campaign.platformFeePayer,
            withdrawalTrigger: campaign.withdrawalTrigger || 'anytime',
          }}
          onSubmit={handleUpdate}
          onCancel={() => router.push(`/org/${slug}/campaigns`)}
          submitLabel="Save changes"
          submittingLabel="Saving..."
        />
      </div>
    </div>
  );
}
