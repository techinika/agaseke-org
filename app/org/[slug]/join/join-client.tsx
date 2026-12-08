'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  Users,
  Shield,
  Star,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import PublicOrgHeader from '@/components/shared/public-org-header';
import PublicOrgFooter from '@/components/shared/public-org-footer';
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
      <div className="min-h-screen py-12">
        <div className="mx-auto max-w-5xl px-4">
          <Skeleton className="mx-auto mb-4 h-10 w-64" />
          <Skeleton className="mx-auto mb-12 h-6 w-96" />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-96 rounded-2xl" />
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
      <div className="min-h-screen bg-background">
        <PublicOrgHeader org={org} slug={slug} />
        <div className="relative h-48 bg-primary sm:h-56">
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-black/15" />
          <div className="absolute inset-x-0 bottom-0 px-4 pb-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-5xl">
              <div className="flex items-end gap-4">
                {org.logoURL && (
                  <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-white p-0.5 shadow-sm sm:size-20">
                    <img
                      src={org.logoURL}
                      alt={org.name}
                      referrerPolicy="no-referrer"
                      className="size-full rounded-[10px] object-cover"
                    />
                  </div>
                )}
                <div className="pb-1">
                  <h1 className="text-2xl font-bold text-white sm:text-3xl lg:text-4xl">
                    Join {org.name}
                  </h1>
                  {plainDescription && (
                    <p className="mt-1 line-clamp-2 max-w-2xl text-sm text-white/85 sm:text-base">
                      {plainDescription}
                    </p>
                  )}
                  {members && (
                    <p className="mt-1 text-xs text-white/75 tabular-nums sm:text-sm">
                      {members.length.toLocaleString()} member{members.length !== 1 ? 's' : ''}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="mx-auto max-w-5xl px-4 py-12 sm:py-16">
          {tiers && tiers.length > 0 ? (
            <div className="grid items-start gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {tiers.map((tier, index) => {
                const isFeatured = tiers.length > 1 && index === 1;
                return (
                  <div
                    key={tier.id}
                    className={`relative rounded-2xl border bg-card transition-colors ${
                      isFeatured ? 'border-primary shadow-sm' : 'hover:border-primary/40'
                    }`}
                  >
                    <div className="p-6 sm:p-8">
                      <div className="flex items-center justify-between">
                        <div>
                          {isFeatured && (
                            <p className="mb-1 text-xs font-semibold text-primary">
                              Popular tier
                            </p>
                          )}
                          <h3 className="text-xl font-bold">{tier.name}</h3>
                        </div>
                        <div
                          className={`flex size-10 items-center justify-center rounded-xl ${
                            isFeatured
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          {index === 0 ? (
                            <Shield className="size-5" />
                          ) : (
                            <Star className="size-5" />
                          )}
                        </div>
                      </div>
                      <p className="mt-2 text-sm text-muted-foreground line-clamp-2">
                        {tier.description}
                      </p>

                      <div className="mt-6">
                        <span className="text-4xl font-bold tabular-nums">
                          {tier.price === 0 ? 'Free' : `${CURRENCY_SYMBOL}${tier.price.toLocaleString()}`}
                        </span>
                        {tier.price > 0 && (
                          <span className="ml-1.5 text-sm text-muted-foreground">
                            /
                            {tier.billingCycle === 'one_time'
                              ? 'once'
                              : tier.billingCycle === 'monthly'
                                ? 'month'
                                : 'year'}
                          </span>
                        )}
                      </div>

                      {tier.benefits.length > 0 && (
                        <ul className="mt-6 space-y-3 border-t pt-6">
                          {tier.benefits.map((benefit, i) => (
                            <li
                              key={i}
                              className="flex items-start gap-3 text-sm"
                            >
                              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                              <span>{benefit}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      <Button
                        className="mt-8 h-11 w-full text-sm font-semibold"
                        variant={isFeatured ? 'default' : 'outline'}
                        onClick={() => handleJoin(tier.id)}
                      >
                        {tier.price === 0 ? 'Join for free' : `Join ${tier.name}`}
                        <ArrowRight className="ml-2 size-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed py-20 text-center">
              <Users className="mx-auto mb-4 size-12 text-muted-foreground/50" />
              <h2 className="text-xl font-semibold">
                No membership tiers available
              </h2>
              <p className="mt-2 text-muted-foreground">
                This organization hasn&apos;t set up membership options yet.
                Check back later.
              </p>
            </div>
          )}
        </div>
        <PublicOrgFooter />
      </div>
    </BrandColorWrapper>
  );
}
