'use client';

import { useState, Suspense } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowUp, ArrowDown, Crown, Check, Tag, Minus, Plus, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader } from '@/components/shared/page-header';
import { QueryErrorBanner } from '@/components/shared/query-error-banner';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import {
  SUBSCRIPTION_PRICING,
  type SubscriptionPlan,
  MULTI_MONTH_DISCOUNT_RATE,
  MIN_MONTHS_FOR_DISCOUNT,
  MAX_SUBSCRIPTION_MONTHS,
} from '@/lib/constants';
import { WORKERS } from '@/lib/workers';
import { useAuthStore } from '@/store/auth-store';
import { toast } from 'sonner';

const planOrder: SubscriptionPlan[] = ['starter', 'growth', 'enterprise'];

function isValidPlan(value: string | null | undefined): value is SubscriptionPlan {
  return !!value && planOrder.includes(value as SubscriptionPlan);
}

function formatPrice(price: number): string {
  return price % 1 === 0 ? price.toString() : price.toFixed(2);
}

function UpgradePageContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const slug = params.slug as string;
  const { user } = useAuthStore();
  const { data: org, isLoading: orgLoading, isError: orgError, refetch: refetchOrg } = useOrganizationBySlug(slug);

  const rawParamPlan = searchParams.get('currentPlan');
  const currentPlan: SubscriptionPlan = isValidPlan(org?.subscriptionPlan)
    ? org.subscriptionPlan
    : isValidPlan(rawParamPlan)
      ? rawParamPlan
      : 'starter';

  const targetPlanParam = searchParams.get('targetPlan');
  const initialMonths = (() => {
    const parsed = parseInt(searchParams.get('months') || '1', 10);
    if (!Number.isFinite(parsed) || parsed < 1) return 1;
    return Math.min(MAX_SUBSCRIPTION_MONTHS, parsed);
  })();
  const [months, setMonths] = useState(initialMonths);
  const [loadingPlan, setLoadingPlan] = useState<SubscriptionPlan | null>(null);

  const currentIdx = planOrder.indexOf(currentPlan);
  const availablePlans = planOrder.filter((_, i) => i !== currentIdx);

  function calculatePrice(planKey: SubscriptionPlan, selectedMonths: number) {
    const info = SUBSCRIPTION_PRICING[planKey];
    const monthlyRate = info.price;
    const subtotal = monthlyRate * selectedMonths;
    const hasDiscount = selectedMonths >= MIN_MONTHS_FOR_DISCOUNT;
    const discountAmount = hasDiscount ? Math.round(subtotal * MULTI_MONTH_DISCOUNT_RATE * 100) / 100 : 0;
    const total = Math.round((subtotal - discountAmount) * 100) / 100;
    const perMonthEffective = selectedMonths > 0 ? Math.round((total / selectedMonths) * 100) / 100 : 0;

    return { monthlyRate, subtotal, hasDiscount, discountAmount, total, perMonthEffective };
  }

  async function handlePlanChange(targetPlan: SubscriptionPlan) {
    if (!user) {
      toast.error('Please log in to change your plan');
      return;
    }
    setLoadingPlan(targetPlan);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`${WORKERS.subscriptions.url}/change-plan`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ slug, plan: targetPlan, months }),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || 'Failed to update plan');
      }

      const data = await res.json();

      if (data.requiresPayment && data.redirectUrl) {
        window.location.assign(data.redirectUrl);
        return;
      }

      toast.success(`Successfully changed to ${SUBSCRIPTION_PRICING[targetPlan].label} plan`);
      router.push(`/org/${slug}/subscription`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to change plan');
    } finally {
      setLoadingPlan(null);
    }
  }

  if (orgLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 rounded-xl" />
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-80 rounded-xl" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      </div>
    );
  }

  const currentInfo = SUBSCRIPTION_PRICING[currentPlan];

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push(`/org/${slug}/subscription`)}
          className="-ml-2"
        >
          <ArrowLeft className="mr-2 size-4" />
          Back to subscription
        </Button>
        <PageHeader
          eyebrow="Billing"
          title="Change Plan"
          description={`Currently active on the ${currentInfo.label} plan`}
        />
      </div>

      {orgError && (
        <QueryErrorBanner
          message="Unable to load current organization plan. Please retry."
          onRetry={() => refetchOrg()}
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-lg">Subscription Duration</CardTitle>
          <CardDescription>Select billing commitment (1–{MAX_SUBSCRIPTION_MONTHS} months)</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              className="size-9 shrink-0"
              onClick={() => setMonths(Math.max(1, months - 1))}
              disabled={months <= 1}
            >
              <Minus className="size-4" />
            </Button>
            <div className="flex flex-1 flex-wrap justify-center gap-1.5">
              {Array.from({ length: MAX_SUBSCRIPTION_MONTHS }, (_, i) => i + 1).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMonths(m)}
                  className={`h-9 min-w-9 rounded-md border px-2.5 font-mono text-xs font-medium tabular-nums transition-colors ${
                    m === months
                      ? 'border-primary bg-primary text-primary-foreground'
                      : m >= MIN_MONTHS_FOR_DISCOUNT
                        ? 'border-success/30 bg-success/10 text-success hover:bg-success/20'
                        : 'bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <Button
              variant="outline"
              size="icon"
              className="size-9 shrink-0"
              onClick={() => setMonths(Math.min(MAX_SUBSCRIPTION_MONTHS, months + 1))}
              disabled={months >= MAX_SUBSCRIPTION_MONTHS}
            >
              <Plus className="size-4" />
            </Button>
          </div>
          {months >= MIN_MONTHS_FOR_DISCOUNT && (
            <div className="mt-3 flex items-center gap-2 text-sm font-medium text-success">
              <Tag className="size-4 shrink-0" />
              {MULTI_MONTH_DISCOUNT_RATE * 100}% discount applied for {months} months
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {availablePlans.map((planKey) => {
          const planInfo = SUBSCRIPTION_PRICING[planKey];
          const isHigher = planOrder.indexOf(planKey) > currentIdx;
          const pricing = calculatePrice(planKey, months);
          const isCardLoading = loadingPlan === planKey;

          const isHighlighted = targetPlanParam === planKey;
          return (
            <Card key={planKey} className={isHighlighted ? 'border-primary' : ''}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {isHigher ? (
                      <ArrowUp className="size-5 text-primary" />
                    ) : (
                      <ArrowDown className="size-5 text-muted-foreground" />
                    )}
                    <CardTitle className="font-display text-lg">{planInfo.label}</CardTitle>
                  </div>
                  <Badge variant={isHigher ? 'default' : 'outline'}>
                    {isHigher ? 'Upgrade' : 'Downgrade'}
                  </Badge>
                </div>
                <CardDescription>
                  {planKey === 'starter' && 'Up to 500 members'}
                  {planKey === 'growth' && '500 – 1,000 members'}
                  {planKey === 'enterprise' && '1,000+ members'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <span className="font-mono text-3xl font-bold tabular-nums">
                    {pricing.total === 0 ? 'Free' : `$${formatPrice(pricing.total)}`}
                  </span>
                  {pricing.total > 0 && (
                    <span className="text-sm text-muted-foreground tabular-nums">/{months}mo</span>
                  )}
                  {pricing.hasDiscount && (
                    <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                      ${formatPrice(pricing.monthlyRate)}/mo &middot; save {(MULTI_MONTH_DISCOUNT_RATE * 100).toFixed(0)}%
                    </p>
                  )}
                </div>

                {pricing.hasDiscount && (
                  <div className="flex items-center gap-2 rounded-md bg-success/10 px-3 py-2 text-xs font-medium text-success tabular-nums">
                    <Tag className="size-3.5 shrink-0" />
                    Save ${formatPrice(pricing.discountAmount)} ({(MULTI_MONTH_DISCOUNT_RATE * 100).toFixed(0)}% off)
                  </div>
                )}

                <div className="rounded-md bg-muted/50 px-3 py-2 text-center font-mono text-xs font-medium tabular-nums">
                  {(planInfo.platformFeeRate * 100).toFixed(0)}% transaction fee
                </div>

                <Separator />

                {isHigher && (
                  <div className="rounded-md bg-muted/40 p-4">
                    <h4 className="mb-2 text-sm font-medium">What you get</h4>
                    <ul className="space-y-2 text-sm">
                      <li className="flex items-center gap-2">
                        <Check className="size-4 shrink-0 text-primary" />
                        <span>{(planInfo.platformFeeRate * 100).toFixed(0)}% transaction fee</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="size-4 shrink-0 text-primary" />
                        <span>Up to {planInfo.maxMembers === Infinity ? 'Unlimited' : planInfo.maxMembers.toLocaleString()} members</span>
                      </li>
                      {pricing.hasDiscount && (
                        <li className="flex items-center gap-2">
                          <Check className="size-4 shrink-0 text-success" />
                          <span>Save ${formatPrice(pricing.discountAmount)} with {months}-month commitment</span>
                        </li>
                      )}
                      {planKey === 'enterprise' && (
                        <li className="flex items-center gap-2">
                          <Check className="size-4 shrink-0 text-primary" />
                          <span>Custom domain name</span>
                        </li>
                      )}
                    </ul>
                  </div>
                )}

                {!isHigher && planKey === 'starter' && (
                  <div className="rounded-md bg-muted/40 p-4">
                    <h4 className="mb-2 text-sm font-medium">Changes with Starter</h4>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li>Transaction fee increases to 10%</li>
                      <li>Member limit reduced to 500</li>
                    </ul>
                  </div>
                )}

                <Button
                  className="w-full"
                  variant={isHigher ? 'default' : 'outline'}
                  onClick={() => handlePlanChange(planKey)}
                  disabled={loadingPlan !== null}
                >
                  {isCardLoading ? (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  ) : isHigher ? (
                    <Crown className="mr-2 size-4" />
                  ) : null}
                  {planKey === 'starter'
                    ? 'Downgrade to Starter'
                    : `Pay $${formatPrice(pricing.total)}`
                  }
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export default function UpgradePage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center py-20">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    }>
      <UpgradePageContent />
    </Suspense>
  );
}
