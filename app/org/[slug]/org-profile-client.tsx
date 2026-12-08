'use client';

import Link from 'next/link';
import {
  Users,
  Heart,
  MapPin,
  Calendar,
  Target,
  ChevronRight,
  Shield,
  CreditCard,
  Check,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import PublicOrgHeader from '@/components/shared/public-org-header';
import PublicOrgFooter from '@/components/shared/public-org-footer';
import { RichTextContent } from '@/components/shared/rich-text-content';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { useOrgMembers } from '@/hooks/use-members';
import { useActiveCampaigns } from '@/hooks/use-campaigns';
import { useActiveTiers } from '@/hooks/use-tiers';
import { useCampaignDonationTotals } from '@/hooks/use-campaign-donations';
import { format } from 'date-fns';
import { BrandColorWrapper } from '@/components/shared/brand-color-wrapper';
import { OrgNotFound } from '@/components/shared/org-not-found';
import type { OrgServerData } from '@/lib/firebase/server';
import type { Organization } from '@/types/organization';

interface OrgProfileClientProps {
  slug: string;
  initialOrg: OrgServerData;
}

export default function OrgProfileClient({ slug, initialOrg }: OrgProfileClientProps) {
  const { data: queryOrg, isLoading: orgLoading } = useOrganizationBySlug(slug);
  const org = (queryOrg ?? initialOrg) as Organization | null | undefined;
  const { data: members } = useOrgMembers(org?.id ?? '', 'active');
  const { data: campaigns } = useActiveCampaigns(org?.id ?? '');
  const { data: campaignTotals } = useCampaignDonationTotals(org?.id ?? '');
  const { data: tiers } = useActiveTiers(org?.id ?? '');

  if (orgLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Skeleton className="h-64 w-full" />
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <Skeleton className="mb-4 h-10 w-80" />
          <Skeleton className="mb-8 h-5 w-56" />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-48 rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!org) {
    return <OrgNotFound />;
  }

  return (
    <BrandColorWrapper org={org}>
      <div className="flex min-h-screen flex-col bg-background">
        <PublicOrgHeader org={org} slug={slug} />

        <div className="flex-1">
          {/* Editorial White-Labeled Org Header */}
          <div className="relative overflow-hidden border-b border-border/80 bg-primary">
            {org.coverURL && (
              <img
                src={org.coverURL}
                alt=""
                referrerPolicy="no-referrer"
                className="absolute inset-0 size-full object-cover"
              />
            )}
            <div
              className={
                org.coverURL
                  ? 'absolute inset-0 bg-gradient-to-t from-black/80 via-black/50 to-black/25'
                  : 'absolute inset-0 bg-black/25'
              }
            />
            <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-24 sm:px-6 sm:pt-32 lg:px-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
                {org.logoURL && (
                  <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/20 bg-white shadow-sm sm:size-24">
                    <img
                      src={org.logoURL}
                      alt={org.name}
                      referrerPolicy="no-referrer"
                      className="size-full object-cover"
                    />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h1 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                    {org.name}
                  </h1>
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-white/85">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="size-3.5" />
                      {org.country}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Shield className="size-3.5" />
                      {org.category}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="size-3.5" />
                      Joined {org.createdAt?.toDate ? format(org.createdAt.toDate(), 'MMM yyyy') : 'Recently'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-12">
              <div className="space-y-12 lg:col-span-8">
                <section>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    Mission
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight">
                    About {org.name}
                  </h2>
                  <div className="mt-4">
                    <RichTextContent html={org.description} />
                  </div>
                </section>

                {campaigns && campaigns.length > 0 && (
                  <section className="border-t border-border/70 pt-10">
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-primary">
                          Fundraising
                        </p>
                        <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight">
                          Active Campaigns
                        </h2>
                      </div>
                      <Link
                        href={`/org/${slug}/donate`}
                        className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary hover:underline"
                      >
                        View all <ChevronRight className="size-4" />
                      </Link>
                    </div>
                    <div className="mt-5 grid gap-5 sm:grid-cols-2">
                      {campaigns.slice(0, 2).map((c) => {
                        const computedRaised = campaignTotals?.[c.id] ?? 0;
                        const raisedAmount = Math.max(c.raisedAmount, computedRaised);
                        const progress = c.goalAmount > 0 ? Math.min((raisedAmount / c.goalAmount) * 100, 100) : 0;
                        return (
                          <div
                            key={c.id}
                            className="flex flex-col justify-between rounded-xl border border-border/80 bg-card p-5 transition-colors hover:border-foreground/20"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40">
                                  <Target className="size-4 text-primary" />
                                </div>
                                <span className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
                                  ${raisedAmount.toLocaleString()} raised
                                </span>
                              </div>
                              <h3 className="mt-3.5 text-base font-semibold tracking-tight">{c.title}</h3>
                              <div className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">
                                <RichTextContent html={c.description} />
                              </div>
                            </div>

                            <div className="mt-5">
                              <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                                <span className="font-semibold text-foreground">{Math.round(progress)}%</span>
                                <span className="text-muted-foreground">
                                  ${raisedAmount.toLocaleString()} / ${c.goalAmount.toLocaleString()}
                                </span>
                              </div>
                              <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                                <div
                                  className="h-full rounded-full bg-primary transition-all"
                                  style={{ width: `${Math.min(progress, 100)}%` }}
                                />
                              </div>
                              <Link href={`/org/${slug}/donate?campaignId=${c.id}`} className="mt-4 block">
                                <Button size="sm" className="w-full">
                                  Donate <Heart className="size-3.5" />
                                </Button>
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                <section className="border-t border-border/70 pt-10">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-primary">
                    Community
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight">
                    Membership Tiers
                  </h2>

                  {tiers && tiers.length > 0 ? (
                    <div className="mt-5 grid gap-5 sm:grid-cols-2">
                      {tiers.map((tier) => (
                        <Link
                          key={tier.id}
                          href={`/org/${slug}/join?tierId=${tier.id}`}
                          className="flex flex-col justify-between rounded-xl border border-border/80 bg-card p-5 transition-colors hover:border-primary/50"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <h3 className="font-semibold tracking-tight">{tier.name}</h3>
                                <p className="mt-1 text-sm text-muted-foreground">{tier.description}</p>
                              </div>
                              <div className="shrink-0 text-right font-mono tabular-nums">
                                <p className="text-xl font-semibold">
                                  {tier.price <= 0 ? 'Free' : `$${tier.price}`}
                                </p>
                                {tier.price > 0 && (
                                  <p className="text-[11px] text-muted-foreground">
                                    /{tier.billingCycle === 'one_time' ? 'once' : tier.billingCycle}
                                  </p>
                                )}
                              </div>
                            </div>
                            {tier.benefits.length > 0 && (
                              <ul className="mt-4 space-y-2 border-t border-border/70 pt-4">
                                {tier.benefits.map((b, i) => (
                                  <li key={i} className="flex items-center gap-2 text-xs text-muted-foreground">
                                    <Check className="size-3.5 shrink-0 text-primary" />
                                    <span>{b}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-4 text-sm text-muted-foreground">
                      Membership tiers are being set up.
                    </p>
                  )}

                  <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                    <Link href={`/org/${slug}/join`} className="flex-1">
                      <Button size="lg" className="w-full">
                        Join {org.name}
                        <Users className="size-4" />
                      </Button>
                    </Link>
                    <Link href={`/org/${slug}/donate`} className="flex-1">
                      <Button variant="outline" size="lg" className="w-full">
                        Make a donation
                        <Heart className="size-4" />
                      </Button>
                    </Link>
                  </div>
                </section>
              </div>

              <aside className="space-y-6 lg:col-span-4">
                <div className="rounded-xl border border-border/80 bg-card p-6">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    Organization Ledger
                  </h3>
                  <dl className="mt-4 divide-y divide-border/70 text-sm">
                    <div className="flex items-center justify-between py-3 first:pt-0">
                      <dt className="text-muted-foreground">Category</dt>
                      <dd className="font-medium">{org.category}</dd>
                    </div>
                    <div className="flex items-center justify-between py-3">
                      <dt className="text-muted-foreground">Country</dt>
                      <dd className="font-medium">{org.country}</dd>
                    </div>
                    <div className="flex items-center justify-between py-3">
                      <dt className="text-muted-foreground">Active members</dt>
                      <dd className="font-mono font-medium tabular-nums">{members?.length ?? 0}</dd>
                    </div>
                    <div className="flex items-center justify-between py-3 last:pb-0">
                      <dt className="text-muted-foreground">Status</dt>
                      <dd className="font-medium text-success">
                        {org.status === 'active' ? 'Active' : 'Inactive'}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="rounded-xl border border-primary/35 bg-card p-6">
                  <div className="flex size-10 items-center justify-center rounded-lg border border-border/70 bg-muted/40">
                    <CreditCard className="size-5 text-primary" />
                  </div>
                  <h3 className="mt-4 font-semibold tracking-tight">Support with a donation</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    Every contribution directly strengthens {org.name}&apos;s programs.
                  </p>
                  <Link href={`/org/${slug}/donate`} className="mt-5 block">
                    <Button size="lg" className="w-full">
                      Donate now
                      <Heart className="size-4" />
                    </Button>
                  </Link>
                </div>
              </aside>
            </div>
          </div>
        </div>

        <PublicOrgFooter />
      </div>
    </BrandColorWrapper>
  );
}
