'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { PageHeader } from '@/components/shared/page-header';
import { QueryErrorBanner } from '@/components/shared/query-error-banner';
import {
  PrintPreviewDialog,
  toPrintableOrg,
  type PrintableDocumentData,
} from '@/components/shared/printable-document';
import { Check, Crown, Users, ArrowUp, ArrowDown, Loader2, CreditCard, AlertTriangle, Tag, Printer } from 'lucide-react';
import {
  SUBSCRIPTION_PRICING,
  type SubscriptionPlan,
  MULTI_MONTH_DISCOUNT_RATE,
  MIN_MONTHS_FOR_DISCOUNT,
  MAX_SUBSCRIPTION_MONTHS,
  CURRENCY,
} from '@/lib/constants';
import { useAuthStore } from '@/store/auth-store';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { WORKERS } from '@/lib/workers';

const planOrder: SubscriptionPlan[] = ['starter', 'growth', 'enterprise'];

const planColors: Record<SubscriptionPlan, string> = {
  starter: 'bg-muted text-muted-foreground',
  growth: 'bg-primary/10 text-primary',
  enterprise: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
};

function formatPrice(price: number): string {
  return price % 1 === 0 ? price.toString() : price.toFixed(2);
}

interface PriceBreakdown {
  plan: string;
  planLabel: string;
  monthlyRate: number;
  months: number;
  subtotal: number;
  discountRate: number;
  discountAmount: number;
  total: number;
  hasDiscount: boolean;
  perMonthEffective: number;
}

export default function SubscriptionPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;
  const { user } = useAuthStore();
  const { data: org } = useOrganizationBySlug(slug);
  const [currentPlan, setCurrentPlan] = useState<SubscriptionPlan>('starter');
  const [currentMonths, setCurrentMonths] = useState(1);
  const [currentEndDate, setCurrentEndDate] = useState<string>('');
  const [memberCount, setMemberCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [months, setMonths] = useState(1);
  const [printDoc, setPrintDoc] = useState<PrintableDocumentData | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    async function fetchData() {
      try {
        const token = await user!.getIdToken();
        const res = await fetch(`${WORKERS.subscriptions.url}/get-info`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
          body: JSON.stringify({ slug }),
        });
        if (!res.ok) throw new Error('Failed to load subscription details');
        if (!cancelled) {
          const data = await res.json();
          setCurrentPlan(data.plan || 'starter');
          setCurrentMonths(data.months || 1);
          setCurrentEndDate(data.endDate || '');
          setMemberCount(typeof data.memberCount === 'number' ? data.memberCount : 0);
          setFetchError(false);
        }
      } catch {
        if (!cancelled) {
          setFetchError(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchData();
    return () => { cancelled = true; };
  }, [slug, user, reloadNonce]);

  const plan = SUBSCRIPTION_PRICING[currentPlan];
  const hasFiniteLimit = Number.isFinite(plan.maxMembers) && plan.maxMembers > 0;
  const memberPercentage = hasFiniteLimit ? Math.min((memberCount / plan.maxMembers) * 100, 100) : 0;
  const isNearLimit = hasFiniteLimit && memberPercentage >= 80;
  const isAtLimit = hasFiniteLimit && memberPercentage >= 100;

  function calculatePrice(planKey: SubscriptionPlan, selectedMonths: number): PriceBreakdown {
    const info = SUBSCRIPTION_PRICING[planKey];
    const monthlyRate = info.price;
    const subtotal = monthlyRate * selectedMonths;
    const hasDiscount = selectedMonths >= MIN_MONTHS_FOR_DISCOUNT;
    const discountAmount = hasDiscount ? Math.round(subtotal * MULTI_MONTH_DISCOUNT_RATE * 100) / 100 : 0;
    const total = Math.round((subtotal - discountAmount) * 100) / 100;
    const perMonthEffective = selectedMonths > 0 ? Math.round((total / selectedMonths) * 100) / 100 : 0;

    return {
      plan: planKey,
      planLabel: info.label,
      monthlyRate,
      months: selectedMonths,
      subtotal,
      discountRate: hasDiscount ? MULTI_MONTH_DISCOUNT_RATE : 0,
      discountAmount,
      total,
      hasDiscount,
      perMonthEffective,
    };
  }

  function handleUpgrade(target: SubscriptionPlan) {
    router.push(`/org/${slug}/subscription/upgrade?currentPlan=${currentPlan}&targetPlan=${target}&months=${months}`);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const currentPricing = calculatePrice(currentPlan, currentMonths);

  function handlePrintStatement() {
    const orgMeta = toPrintableOrg(org, slug);
    setPrintDoc({
      docType: 'Subscription Statement',
      docNumber: `SUB-${format(new Date(), 'yyyyMMdd')}`,
      issuedAt: format(new Date(), 'MMM d, yyyy'),
      status: 'Active',
      org: orgMeta,
      billTo: {
        label: 'Subscriber Organization',
        name: orgMeta.name,
        email: orgMeta.contactEmail,
      },
      metadata: [
        { label: 'Active Plan', value: `${plan.label} Plan` },
        { label: 'Term Length', value: `${currentMonths} month${currentMonths > 1 ? 's' : ''}` },
        {
          label: 'Renewal / Expiry',
          value: currentEndDate
            ? new Date(currentEndDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
            : 'Ongoing',
        },
        { label: 'Platform Fee Rate', value: `${(plan.platformFeeRate * 100).toFixed(0)}% per transaction` },
      ],
      summaryMetrics: [
        { label: 'Plan Tier', value: plan.label },
        {
          label: 'Billing Total',
          value: currentPricing.total === 0 ? 'Free' : `$${formatPrice(currentPricing.total)}`,
        },
        {
          label: 'Active Members',
          value: `${memberCount.toLocaleString()} / ${hasFiniteLimit ? plan.maxMembers.toLocaleString() : 'Unlimited'}`,
        },
        { label: 'Fee Rate', value: `${(plan.platformFeeRate * 100).toFixed(0)}%` },
      ],
      lineItems: [
        {
          description: `Quorum ${plan.label} Organization Plan`,
          detail: `Capacity up to ${hasFiniteLimit ? `${plan.maxMembers.toLocaleString()} members` : 'unlimited members'} · White-labeled pages & SMTP`,
          quantity: `${currentMonths} mo`,
          amount: currentPricing.subtotal === 0 ? `0 ${CURRENCY}` : `${formatPrice(currentPricing.subtotal)} ${CURRENCY}`,
        },
      ],
      totals: [
        ...(currentPricing.hasDiscount
          ? [
              {
                label: `Multi-month discount (${(MULTI_MONTH_DISCOUNT_RATE * 100).toFixed(0)}%)`,
                value: `-${formatPrice(currentPricing.discountAmount)} ${CURRENCY}`,
              },
            ]
          : []),
        {
          label: 'Total Plan Charge',
          value: currentPricing.total === 0 ? `0 ${CURRENCY}` : `${formatPrice(currentPricing.total)} ${CURRENCY}`,
          bold: true,
        },
      ],
    });
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Billing"
        title="Subscription"
        description="Manage plan capacity, platform fee rates, and multi-month commitments"
        action={
          <Button variant="outline" size="sm" onClick={handlePrintStatement} className="whitespace-nowrap">
            <Printer className="size-4" />
            Print statement
          </Button>
        }
      />

      {fetchError && (
        <QueryErrorBanner
          message="Could not reach the billing service. Displayed plan details may be out of date."
          onRetry={() => {
            setLoading(true);
            setFetchError(false);
            setReloadNonce((n) => n + 1);
          }}
        />
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className={`flex size-10 items-center justify-center rounded-md ${planColors[currentPlan]}`}>
                <Crown className="size-5" />
              </div>
              <div>
                <CardTitle className="font-display text-lg">Current Plan</CardTitle>
                <CardDescription>
                  {plan.label} plan &middot; {currentMonths} month{currentMonths > 1 ? 's' : ''}
                  {currentEndDate && (
                    <> &middot; expires {new Date(currentEndDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</>
                  )}
                </CardDescription>
              </div>
            </div>
            <Badge variant="outline" className={`${planColors[currentPlan]} font-mono tabular-nums`}>
              {currentPricing.total === 0 ? 'Free' : `$${formatPrice(currentPricing.total)}/${currentMonths > 1 ? `${currentMonths}mo` : 'mo'}`}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid divide-y sm:grid-cols-2 sm:divide-x sm:divide-y-0 rounded-lg border border-border/80 bg-muted/20">
            <div className="p-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Monthly rate</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                {currentPricing.monthlyRate === 0 ? 'Free' : `$${formatPrice(currentPricing.monthlyRate)}`}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                per month
                {currentPricing.hasDiscount && (
                  <span className="ml-1 text-success">
                    (${formatPrice(currentPricing.perMonthEffective)}/mo effective)
                  </span>
                )}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Platform fee</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{(plan.platformFeeRate * 100).toFixed(0)}%</p>
              <p className="mt-1 text-xs text-muted-foreground">on donations &amp; memberships</p>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-muted-foreground">
                <Users className="size-4" />
                Active member capacity
              </span>
              <span className="font-mono font-medium tabular-nums">
                {memberCount.toLocaleString()} / {hasFiniteLimit ? plan.maxMembers.toLocaleString() : 'Unlimited'}
              </span>
            </div>
            {hasFiniteLimit && (
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full transition-all ${isAtLimit ? 'bg-destructive' : isNearLimit ? 'bg-amber-500' : 'bg-primary'}`}
                  style={{ width: `${memberPercentage}%` }}
                />
              </div>
            )}
            {isAtLimit && (
              <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertTriangle className="size-4 shrink-0" />
                You have reached the member limit. Upgrade to add more members.
              </div>
            )}
            {isNearLimit && !isAtLimit && (
              <div className="flex items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
                <AlertTriangle className="size-4 shrink-0" />
                You are approaching the member limit for your current plan.
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold">Compare billing duration</p>
          <p className="text-xs text-muted-foreground">
            Save {(MULTI_MONTH_DISCOUNT_RATE * 100).toFixed(0)}% when paying for {MIN_MONTHS_FOR_DISCOUNT}–{MAX_SUBSCRIPTION_MONTHS} months upfront
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[1, 3, 5, 6, 12].map((presetMonths) => (
            <button
              key={presetMonths}
              type="button"
              onClick={() => setMonths(presetMonths)}
              className={`rounded-md border px-3 py-1.5 font-mono text-xs font-medium tabular-nums transition-colors ${
                months === presetMonths
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              {presetMonths} mo{presetMonths >= MIN_MONTHS_FOR_DISCOUNT ? ' (-10%)' : ''}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {planOrder.map((planKey) => {
          const planInfo = SUBSCRIPTION_PRICING[planKey];
          const isCurrent = planKey === currentPlan;
          const isHigher = planOrder.indexOf(planKey) > planOrder.indexOf(currentPlan);
          const displayPrice = calculatePrice(planKey, months);

          return (
            <Card key={planKey} className={isCurrent ? 'border-primary' : ''}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="font-display text-lg">{planInfo.label}</CardTitle>
                  {isCurrent && (
                    <Badge variant="default" className="text-xs">
                      Current
                    </Badge>
                  )}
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
                    {displayPrice.total === 0 ? 'Free' : `$${formatPrice(displayPrice.total)}`}
                  </span>
                  {displayPrice.total > 0 && (
                    <span className="text-sm text-muted-foreground tabular-nums">
                      /{months}mo
                    </span>
                  )}
                  {displayPrice.hasDiscount && planKey !== 'starter' && (
                    <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                      ${formatPrice(displayPrice.monthlyRate)}/mo &middot; save {(MULTI_MONTH_DISCOUNT_RATE * 100).toFixed(0)}%
                    </p>
                  )}
                </div>

                {displayPrice.hasDiscount && planKey !== 'starter' && (
                  <div className="flex items-center gap-2 rounded-md bg-success/10 px-3 py-2 text-xs font-medium text-success tabular-nums">
                    <Tag className="size-3.5 shrink-0" />
                    Save ${formatPrice(displayPrice.discountAmount)} ({(MULTI_MONTH_DISCOUNT_RATE * 100).toFixed(0)}% off)
                  </div>
                )}

                <div className="rounded-md bg-muted/50 px-3 py-2 text-center font-mono text-xs font-medium tabular-nums">
                  {(planInfo.platformFeeRate * 100).toFixed(0)}% transaction fee
                </div>

                <ul className="space-y-2 text-sm">
                  <li className="flex items-center gap-2">
                    <Check className="size-4 shrink-0 text-primary" />
                    Unlimited donation campaigns
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="size-4 shrink-0 text-primary" />
                    White-labeled public pages
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="size-4 shrink-0 text-primary" />
                    Bank payout &amp; custom SMTP
                  </li>
                  {planKey !== 'starter' && (
                    <li className="flex items-center gap-2">
                      <Check className="size-4 shrink-0 text-primary" />
                      Priority support
                    </li>
                  )}
                  {planKey === 'enterprise' && (
                    <li className="flex items-center gap-2">
                      <Check className="size-4 shrink-0 text-primary" />
                      Custom domain name
                    </li>
                  )}
                </ul>

                {!isCurrent && (
                  <Button
                    className="w-full"
                    variant={isHigher ? 'default' : 'outline'}
                    onClick={() => handleUpgrade(planKey)}
                  >
                    {isHigher ? (
                      <>
                        <ArrowUp className="mr-2 size-4" />
                        Upgrade
                      </>
                    ) : (
                      <>
                        <ArrowDown className="mr-2 size-4" />
                        Downgrade
                      </>
                    )}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-lg">Billing Information</CardTitle>
          <CardDescription>How subscriptions and platform fees operate</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid divide-y sm:grid-cols-2 sm:divide-x sm:divide-y-0 rounded-lg border border-border/80">
            <div className="p-4">
              <div className="flex items-center gap-2">
                <CreditCard className="size-4 text-muted-foreground" />
                <p className="text-sm font-medium">Payment method</p>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Card payments processed securely via PesaPal (USD)
              </p>
            </div>
            <div className="p-4">
              <div className="flex items-center gap-2">
                <Crown className="size-4 text-muted-foreground" />
                <p className="text-sm font-medium">Multi-month discount</p>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Save {(MULTI_MONTH_DISCOUNT_RATE * 100).toFixed(0)}% when committing to {MIN_MONTHS_FOR_DISCOUNT}+ months upfront
              </p>
            </div>
          </div>

          <Separator />

          <div className="rounded-lg bg-muted/40 p-4">
            <h4 className="text-sm font-medium">Fee structure</h4>
            <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
              <li>&bull; Starter plan: 10% platform fee on all donations and memberships</li>
              <li>&bull; Growth &amp; Enterprise plans: 5% platform fee on all donations and memberships</li>
              <li>&bull; Subscription fee is separate from the per-transaction fee</li>
              <li>&bull; Choose whether the organization absorbs the fee or donors cover it at checkout</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      <PrintPreviewDialog document={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}
