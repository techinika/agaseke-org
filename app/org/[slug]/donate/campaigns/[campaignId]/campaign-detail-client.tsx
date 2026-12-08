'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft, ChevronRight, Calendar, Target, Heart, Lock, Shield, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import PublicOrgHeader from '@/components/shared/public-org-header';
import PublicOrgFooter from '@/components/shared/public-org-footer';
import { RichTextContent } from '@/components/shared/rich-text-content';
import { OrgNotFound } from '@/components/shared/org-not-found';
import { BrandColorWrapper } from '@/components/shared/brand-color-wrapper';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { useCampaign } from '@/hooks/use-campaigns';
import { useCampaignDonationTotals } from '@/hooks/use-campaign-donations';
import { CURRENCY } from '@/lib/constants';
import { format } from 'date-fns';
import type { Organization } from '@/types/organization';
import type { OrgServerData } from '@/lib/firebase/server';

interface CampaignDetailClientProps {
  slug: string;
  campaignId: string;
  initialOrg: OrgServerData | null;
}

export default function CampaignDetailClient({ slug, campaignId, initialOrg }: CampaignDetailClientProps) {
  const router = useRouter();
  const { data: queryOrg, isLoading: orgLoading } = useOrganizationBySlug(slug);
  const org = (queryOrg ?? initialOrg) as Organization | null | undefined;
  const { data: campaign, isLoading: campaignLoading } = useCampaign(org?.id ?? '', campaignId);
  const { data: campaignTotals } = useCampaignDonationTotals(org?.id ?? '');

  if (orgLoading || campaignLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <Skeleton className="mb-8 h-52 rounded-xl" />
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-4"><Skeleton className="h-80 rounded-xl" /></div>
            <div className="lg:col-span-8"><Skeleton className="h-96 rounded-xl" /></div>
          </div>
        </div>
      </div>
    );
  }

  if (!org || !campaign) {
    return <OrgNotFound />;
  }

  const computedRaised = campaignTotals?.[campaign.id] ?? 0;
  const raised = Math.max(campaign.raisedAmount, computedRaised);
  const goal = campaign.goalAmount;
  const progress = goal > 0 ? Math.min((raised / goal) * 100, 100) : 0;
  const remaining = Math.max(goal - raised, 0);

  return (
    <BrandColorWrapper org={org}>
      <div className="flex min-h-screen flex-col bg-background">
        <PublicOrgHeader org={org} slug={slug} />

        <div className="flex-1">
          <div className="relative border-b border-border/80 bg-primary">
            <div className="absolute inset-0 bg-black/30" />
            <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6 lg:px-8">
              <button
                onClick={() => router.push(`/org/${slug}/donate`)}
                className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-white/85 transition-colors hover:text-white"
              >
                <ArrowLeft className="size-4" />
                Back to donate
              </button>
              <h1 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                {campaign.title}
              </h1>
              {campaign.endDate && (
                <p className="mt-2.5 flex items-center gap-2 text-sm text-white/80">
                  <Calendar className="size-4" />
                  Ends {format(campaign.endDate.toDate(), 'MMMM d, yyyy')}
                </p>
              )}
            </div>
          </div>

          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <div className="sticky top-24 space-y-5">
                  <Card>
                    <CardContent className="space-y-5 p-6">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                          Raised so far
                        </p>
                        <p className="mt-1 font-mono text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                          ${raised.toLocaleString()} <span className="text-base font-normal text-muted-foreground">{CURRENCY}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                          of ${goal.toLocaleString()} {CURRENCY} goal
                        </p>
                      </div>

                      <div>
                        <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                          <span className="font-semibold text-primary">{Math.round(progress)}% funded</span>
                          <span className="text-muted-foreground">${remaining.toLocaleString()} to go</span>
                        </div>
                        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary transition-all duration-500"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 divide-x divide-border/70 rounded-lg border border-border/70 bg-muted/25">
                        <div className="p-3.5">
                          <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                            <Target className="size-3.5 text-primary" /> Goal
                          </div>
                          <p className="mt-1 font-mono text-base font-semibold tabular-nums">
                            ${goal.toLocaleString()}
                          </p>
                        </div>
                        <div className="p-3.5">
                          <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                            <Heart className="size-3.5 text-primary" /> Raised
                          </div>
                          <p className="mt-1 font-mono text-base font-semibold tabular-nums">
                            ${raised.toLocaleString()}
                          </p>
                        </div>
                      </div>

                      {campaign.coverURL && (
                        <div className="aspect-video overflow-hidden rounded-lg border border-border/70 bg-zinc-900">
                          <img
                            src={campaign.coverURL}
                            alt={campaign.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </div>
                      )}

                      <Button
                        className="w-full"
                        size="lg"
                        onClick={() => router.push(`/org/${slug}/donate?campaignId=${campaign.id}`)}
                      >
                        Donate to this campaign
                        <ChevronRight className="size-4" />
                      </Button>

                      {campaign.endDate && (
                        <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                          <Calendar className="size-3.5" />
                          Campaign ends {format(campaign.endDate.toDate(), 'MMM d, yyyy')}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  <div className="flex items-center justify-center gap-5 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5"><Lock className="size-3.5" /> Secure</span>
                    <span className="flex items-center gap-1.5"><Shield className="size-3.5" /> Protected</span>
                    <span className="flex items-center gap-1.5"><CreditCard className="size-3.5" /> Cards accepted</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                <Card>
                  <CardContent className="p-6 sm:p-8">
                    {campaign.description ? (
                      <RichTextContent html={campaign.description} className="prose-base" />
                    ) : (
                      <p className="py-12 text-center text-sm text-muted-foreground">
                        No description provided.
                      </p>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </div>

        <PublicOrgFooter />
      </div>
    </BrandColorWrapper>
  );
}
