'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Check, Users, Shield, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import PublicOrgHeader from '@/components/shared/public-org-header';
import PublicOrgFooter from '@/components/shared/public-org-footer';
import { EmptyState } from '@/components/shared/empty-state';
import { useActiveTiers } from '@/hooks/use-tiers';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { useOrgMembers } from '@/hooks/use-members';
import { useAuthStore } from '@/store/auth-store';
import { CURRENCY_SYMBOL } from '@/lib/constants';
import { BrandColorWrapper } from '@/components/shared/brand-color-wrapper';
import { OrgNotFound } from '@/components/shared/org-not-found';
import { stripHtml } from '@/lib/sanitize-html';
import type { OrgServerData } from '@/lib/firebase/server';
import type { Organization } from '@/types/organization';

interface JoinClientProps {
  slug: string;
  initialOrg: OrgServerData | null;
}

export default function JoinClient({ slug, initialOrg }: JoinClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading: authLoading } = useAuthStore();
  const { data: queryOrg, isLoading: orgLoading } = useOrganizationBySlug(slug);
  const org = (queryOrg ?? initialOrg) as Organization | null | undefined;
  const { data: tiers, isLoading: tiersLoading } = useActiveTiers(org?.id ?? '');
  const { data: members } = useOrgMembers(org?.id ?? '', 'active');

  const preselectedTierId = searchParams.get('tierId');
  const preselectedTierValid = !!(
    preselectedTierId &&
    !orgLoading &&
    !tiersLoading &&
    tiers?.some((t) => t.id === preselectedTierId)
  );

  useEffect(() => {
    if (!preselectedTierValid || authLoading || !preselectedTierId) return;
    if (!user) {
      router.replace(`/auth/login?redirect=/org/${slug}/join?tierId=${preselectedTierId}`);
    } else {
      router.replace(`/org/${slug}/join/checkout?tierId=${preselectedTierId}`);
    }
  }, [preselectedTierValid, authLoading, preselectedTierId, user, router, slug]);

  function handleJoin(tierId: string) {
    if (!user) {
      router.push(`/auth/login?redirect=/org/${slug}/join?tierId=${tierId}`);
      return;
    }
    router.push(`/org/${slug}/join/checkout?tierId=${tierId}`);
  }

  if (orgLoading || tiersLoading || preselectedTierValid) {
    return (
      <div className="min-h-screen bg-background py-12">
        <div className="mx-auto max-w-5xl px-4">
          <Skeleton className="mx-auto mb-4 h-10 w-64" />
          <Skeleton className="mx-auto mb-12 h-6 w-96" />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-96 rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!org) {
    return <OrgNotFound icon={Users} />;
  }

  const plainDescription = stripHtml(org.description);

  return (
    <BrandColorWrapper org={org}>
      <div className="flex min-h-screen flex-col bg-background">
        <PublicOrgHeader org={org} slug={slug} />

        <div className="flex-1">
          <div className="relative border-b border-border/80 bg-primary">
            <div className="absolute inset-0 bg-black/25" />
            <div className="relative mx-auto max-w-5xl px-4 pb-10 pt-14 sm:px-6 lg:px-8">
              <div className="flex items-end gap-4">
                {org.logoURL && (
                  <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/20 bg-white sm:size-20">
                    <img
                      src={org.logoURL}
                      alt={org.name}
                      referrerPolicy="no-referrer"
                      className="size-full object-cover"
                    />
                  </div>
                )}
                <div className="min-w-0">
                  <h1 className="font-display text-2xl font-semibold text-white sm:text-3xl lg:text-4xl">
                    Join {org.name}
                  </h1>
                  {plainDescription && (
                    <p className="mt-1.5 line-clamp-2 max-w-2xl text-sm text-white/85">
                      {plainDescription}
                    </p>
                  )}
                  {members && (
                    <p className="mt-1.5 font-mono text-xs text-white/75 tabular-nums">
                      {members.length.toLocaleString()} active member{members.length !== 1 ? 's' : ''}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
            {tiers && tiers.length > 0 ? (
              <div className="grid items-start gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {tiers.map((tier, index) => {
                  const isFeatured = tiers.length > 1 && index === 1;
                  return (
                    <div
                      key={tier.id}
                      className={`flex flex-col rounded-xl border bg-card p-6 sm:p-7 ${
                        isFeatured ? 'border-primary' : 'border-border/80 hover:border-foreground/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          {isFeatured && (
                            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-primary">
                              Popular tier
                            </p>
                          )}
                          <h2 className="text-lg font-semibold tracking-tight">{tier.name}</h2>
                        </div>
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40">
                          {index === 0 ? (
                            <Shield className="size-4 text-primary" />
                          ) : (
                            <Star className="size-4 text-primary" />
                          )}
                        </div>
                      </div>

                      <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                        {tier.description}
                      </p>

                      <div className="mt-6 flex items-baseline gap-1 font-mono tabular-nums">
                        <span className="text-3xl font-semibold tracking-tight">
                          {tier.price === 0 ? 'Free' : `${CURRENCY_SYMBOL}${tier.price.toLocaleString()}`}
                        </span>
                        {tier.price > 0 && (
                          <span className="text-xs text-muted-foreground">
                            /{tier.billingCycle === 'one_time' ? 'once' : tier.billingCycle === 'monthly' ? 'mo' : 'yr'}
                          </span>
                        )}
                      </div>

                      {tier.benefits.length > 0 && (
                        <ul className="mt-6 space-y-2.5 border-t border-border/70 pt-5">
                          {tier.benefits.map((benefit, i) => (
                            <li key={i} className="flex items-start gap-2.5 text-sm">
                              <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                              <span>{benefit}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      <Button
                        className="mt-8 w-full"
                        size="lg"
                        variant={isFeatured ? 'default' : 'outline'}
                        onClick={() => handleJoin(tier.id)}
                      >
                        {tier.price === 0 ? 'Join for free' : `Join ${tier.name}`}
                        <ArrowRight className="size-4" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={Users}
                title="No membership tiers available"
                description="This organization hasn't published membership plans yet. Check back soon."
              />
            )}
          </div>
        </div>

        <PublicOrgFooter />
      </div>
    </BrandColorWrapper>
  );
}
