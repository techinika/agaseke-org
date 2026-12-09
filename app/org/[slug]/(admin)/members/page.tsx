'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Plus, Users, Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { QueryErrorBanner } from '@/components/shared/query-error-banner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { TierCard } from '@/components/members/tier-card';
import { MemberTable } from '@/components/members/member-table';
import { useTiers, useUpdateTier, useDeleteTier } from '@/hooks/use-tiers';
import { useOrgMembers } from '@/hooks/use-members';
import { useMemberships } from '@/hooks/use-memberships';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { getPlatformFeeRate } from '@/lib/fees';
import { Tier } from '@/types/membership';
import { toast } from 'sonner';

export default function MembersPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { data: org } = useOrganizationBySlug(slug);
  const orgId = org?.id ?? '';

  const { data: tiers, isLoading: tiersLoading, isError: tiersError, refetch: refetchTiers } = useTiers(orgId);
  const { data: members, isLoading: membersLoading, isError: membersError, refetch: refetchMembers } = useOrgMembers(orgId);
  const { data: memberships, isError: membershipsError, refetch: refetchMemberships } = useMemberships(orgId);
  const hasError = tiersError || membersError || membershipsError;

  const updateTier = useUpdateTier(orgId);
  const deleteTier = useDeleteTier(orgId);
  const [tierToDelete, setTierToDelete] = useState<Tier | null>(null);

  const feeRate = getPlatformFeeRate(org?.subscriptionPlan ?? 'starter');

  function handleEdit(tier: Tier) {
    router.push(`/org/${slug}/members/tiers/${tier.id}/edit`);
  }

  async function handleToggleActive(tier: Tier) {
    try {
      await updateTier.mutateAsync({ tierId: tier.id, data: { isActive: !tier.isActive } });
      toast.success(tier.isActive ? 'Tier deactivated' : 'Tier activated');
    } catch {
      toast.error('Failed to toggle tier');
    }
  }

  async function confirmDeleteTier() {
    if (!tierToDelete) return;
    try {
      await deleteTier.mutateAsync(tierToDelete.id);
      toast.success('Tier deleted');
      setTierToDelete(null);
    } catch {
      toast.error('Failed to delete tier');
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Community"
        title="Members"
        description="Manage member roster, status, and subscription tiers"
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => router.push(`/org/${slug}/members/add`)}>
              <Plus className="mr-2 size-4" />
              Add member
            </Button>
            <Button onClick={() => router.push(`/org/${slug}/members/tiers/new`)}>
              <Plus className="mr-2 size-4" />
              New tier
            </Button>
          </div>
        }
      />

      {hasError && (
        <QueryErrorBanner
          message="Unable to load member roster or tiers. Please retry."
          onRetry={() => {
            refetchTiers();
            refetchMembers();
            refetchMemberships();
          }}
        />
      )}

      <Tabs defaultValue="members">
        <TabsList>
          <TabsTrigger value="members">
            <Users className="mr-2 size-4" />
            Members
          </TabsTrigger>
          <TabsTrigger value="tiers">
            <Layers className="mr-2 size-4" />
            Tiers
          </TabsTrigger>
        </TabsList>

        <TabsContent value="members" className="mt-6">
          <MemberTable
            members={members ?? []}
            tiers={tiers ?? []}
            memberships={memberships ?? []}
            isLoading={membersLoading}
            org={org}
          />
        </TabsContent>

        <TabsContent value="tiers" className="mt-6">
          {tiersLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
              ))}
            </div>
          ) : tiers && tiers.length > 0 ? (
            <div className="space-y-3">
              {tiers.map((tier) => (
                <TierCard
                  key={tier.id}
                  tier={tier}
                  feeRate={feeRate}
                  onEdit={handleEdit}
                  onToggleActive={handleToggleActive}
                  onDelete={setTierToDelete}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Layers}
              title="No tiers yet"
              description="Create membership tiers to offer different levels of access and benefits."
              action={
                <Button onClick={() => router.push(`/org/${slug}/members/tiers/new`)}>
                  <Plus className="mr-2 size-4" />
                  Create your first tier
                </Button>
              }
            />
          )}
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={!!tierToDelete}
        onOpenChange={(open) => { if (!open) setTierToDelete(null); }}
        title="Delete membership tier"
        description={`Delete "${tierToDelete?.name}"? Existing members on this tier will keep their records, but new signups won't see it.`}
        confirmLabel="Delete tier"
        isPending={deleteTier.isPending}
        onConfirm={confirmDeleteTier}
      />
    </div>
  );
}
