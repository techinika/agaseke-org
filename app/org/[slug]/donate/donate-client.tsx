'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, Shield, Lock, CreditCard, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import PublicOrgHeader from '@/components/shared/public-org-header';
import PublicOrgFooter from '@/components/shared/public-org-footer';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { useActiveCampaigns } from '@/hooks/use-campaigns';
import { useCampaignDonationTotals } from '@/hooks/use-campaign-donations';
import { useAuthStore } from '@/store/auth-store';
import { CURRENCY, CURRENCY_SYMBOL, DONATION_FREQUENCIES } from '@/lib/constants';
import { format } from 'date-fns';
import type { Organization } from '@/types/organization';
import { BrandColorWrapper } from '@/components/shared/brand-color-wrapper';
import { OrgNotFound } from '@/components/shared/org-not-found';
import type { OrgServerData } from '@/lib/firebase/server';
import { toast } from 'sonner';

const AMOUNT_PRESETS = [10, 25, 50, 100, 250];
type Frequency = (typeof DONATION_FREQUENCIES)[number];

interface DonateClientProps {
  slug: string;
  initialOrg: OrgServerData | null;
}

export default function DonateClient({ slug, initialOrg }: DonateClientProps) {
  const router = useRouter();
  const { user, profile } = useAuthStore();
  const { data: queryOrg, isLoading: orgLoading } = useOrganizationBySlug(slug);
  const org = (queryOrg ?? initialOrg) as Organization | null | undefined;
  const { data: campaigns, isLoading: campaignsLoading } = useActiveCampaigns(org?.id ?? '');
  const { data: campaignTotals } = useCampaignDonationTotals(org?.id ?? '');

  const [amount, setAmount] = useState(50);
  const [customAmount, setCustomAmount] = useState('');
  const [frequency, setFrequency] = useState<Frequency>('one_time');
  const [campaignId, setCampaignId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('campaignId') ?? '';
    }
    return '';
  });

  const [donorNameOverride, setDonorNameOverride] = useState<string | null>(null);
  const [donorEmailOverride, setDonorEmailOverride] = useState<string | null>(null);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [message, setMessage] = useState('');

  const donorName = donorNameOverride ?? (profile?.displayName || user?.displayName || '');
  const donorEmail = donorEmailOverride ?? (profile?.email || user?.email || '');

  const parsedCustom = customAmount ? parseFloat(customAmount) : NaN;
  const displayAmount = customAmount
    ? (Number.isFinite(parsedCustom) && parsedCustom > 0 ? Math.round(parsedCustom * 100) / 100 : 0)
    : amount;

  function handlePresetClick(value: number) {
    setAmount(value);
    setCustomAmount('');
  }

  function handleProceed() {
    if (!Number.isFinite(displayAmount) || displayAmount < 1) {
      toast.error(`Minimum donation amount is ${CURRENCY_SYMBOL}1.`);
      return;
    }
    if (!isAnonymous && donorEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(donorEmail.trim())) {
      toast.error('Please enter a valid email address for your receipt.');
      return;
    }
    const params = new URLSearchParams({
      amount: displayAmount.toString(),
      frequency,
      campaignId: campaignId || '',
      donorName: isAnonymous ? 'Anonymous' : (donorName.trim() || 'Supporter'),
      donorEmail: isAnonymous ? '' : donorEmail.trim(),
      message: message.trim(),
    });
    router.push(`/org/${slug}/donate/checkout?${params}`);
  }

  if (orgLoading || campaignsLoading) {
    return (
      <div className="min-h-screen bg-background py-12">
        <div className="mx-auto max-w-3xl px-4">
          <Skeleton className="mx-auto mb-8 h-40 max-w-md rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!org) {
    return <OrgNotFound />;
  }

  const frequencyLabels: Record<Frequency, string> = {
    one_time: 'One time',
    monthly: 'Monthly',
    annual: 'Annual',
  };

  return (
    <BrandColorWrapper org={org}>
      <div className="flex min-h-screen flex-col bg-background">
        <PublicOrgHeader org={org} slug={slug} />

        <div className="flex-1">
          <div className="relative border-b border-border/80 bg-primary">
            <div className="absolute inset-0 bg-black/25" />
            <div className="relative mx-auto max-w-3xl px-4 pb-10 pt-14 sm:px-6 lg:px-8">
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
                    Support {org.name}
                  </h1>
                  <p className="mt-1.5 max-w-2xl text-sm text-white/85">
                    Your contribution goes directly toward advancing our mission.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
            <Card>
              <CardContent className="space-y-8 p-6 sm:p-8">
                <div>
                  <Label className="mb-3 block text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    1. Select amount
                  </Label>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {AMOUNT_PRESETS.map((preset) => (
                      <button
                        type="button"
                        key={preset}
                        onClick={() => handlePresetClick(preset)}
                        className={`h-11 rounded-lg border font-mono text-sm font-semibold tabular-nums transition-colors ${
                          amount === preset && !customAmount
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background hover:border-primary/50 hover:bg-muted/50'
                        }`}
                      >
                        {CURRENCY_SYMBOL}{preset}
                      </button>
                    ))}
                  </div>
                  <div className="relative mt-3">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-medium text-muted-foreground">
                      {CURRENCY}
                    </span>
                    <Input
                      type="number"
                      min={1}
                      step="0.01"
                      placeholder="Custom amount"
                      value={customAmount}
                      onChange={(e) => {
                        setCustomAmount(e.target.value);
                        setAmount(0);
                      }}
                      className="h-11 pl-14 font-mono text-base tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <Label className="mb-3 block text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    2. Choose frequency
                  </Label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(Object.entries(frequencyLabels) as [Frequency, string][]).map(([key, label]) => (
                      <button
                        type="button"
                        key={key}
                        onClick={() => setFrequency(key)}
                        className={`h-11 rounded-lg border text-sm font-medium transition-colors ${
                          frequency === key
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background hover:border-primary/50 hover:bg-muted/50'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {campaigns && campaigns.length > 0 && (
                  <div>
                    <Label className="mb-3 block text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      3. Allocate to (optional)
                    </Label>
                    <div className="grid gap-2.5">
                      <button
                        type="button"
                        onClick={() => setCampaignId('')}
                        className={`rounded-xl border p-4 text-left transition-colors ${
                          campaignId === ''
                            ? 'border-primary bg-primary/5'
                            : 'border-border/80 hover:border-foreground/25'
                        }`}
                      >
                        <p className="text-sm font-semibold">General fund</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Support the organization wherever help is needed most
                        </p>
                      </button>
                      {campaigns.map((c) => {
                        const computedRaised = campaignTotals?.[c.id] ?? 0;
                        const raisedAmount = Math.max(c.raisedAmount, computedRaised);
                        const progress = c.goalAmount > 0 ? Math.min((raisedAmount / c.goalAmount) * 100, 100) : 0;
                        return (
                          <div key={c.id} className="relative">
                            <button
                              type="button"
                              onClick={() => setCampaignId(c.id)}
                              className={`w-full rounded-xl border p-4 pr-11 text-left transition-colors ${
                                campaignId === c.id
                                  ? 'border-primary bg-primary/5'
                                  : 'border-border/80 hover:border-foreground/25'
                              }`}
                            >
                              <p className="text-sm font-semibold">{c.title}</p>
                              <p className="mt-1 font-mono text-xs text-muted-foreground tabular-nums">
                                ${raisedAmount.toLocaleString()} / ${c.goalAmount.toLocaleString()} {CURRENCY}
                                {c.endDate?.toDate && ` · Ends ${format(c.endDate.toDate(), 'MMM d, yyyy')}`}
                              </p>
                              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                <div
                                  className="h-full rounded-full bg-primary transition-all"
                                  style={{ width: `${progress}%` }}
                                />
                              </div>
                            </button>
                            <Link
                              href={`/org/${slug}/donate/campaigns/${c.id}`}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                              title="View campaign details"
                              aria-label={`View ${c.title} details`}
                            >
                              <ExternalLink className="size-4" />
                            </Link>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <Label className="mb-3 block text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    4. Your information
                  </Label>
                  <div className="space-y-4">
                    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border/80 p-3.5 transition-colors hover:bg-muted/40">
                      <input
                        type="checkbox"
                        checked={isAnonymous}
                        onChange={(e) => setIsAnonymous(e.target.checked)}
                        className="size-4 rounded border-muted-foreground text-primary accent-primary"
                      />
                      <div>
                        <p className="text-sm font-medium">Donate anonymously</p>
                        <p className="text-xs text-muted-foreground">Your name won&apos;t appear publicly</p>
                      </div>
                    </label>
                    {!isAnonymous && (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Input
                          placeholder="Your name"
                          value={donorName}
                          onChange={(e) => setDonorNameOverride(e.target.value)}
                          className="h-11"
                        />
                        <Input
                          type="email"
                          placeholder="Your email (for receipt)"
                          value={donorEmail}
                          onChange={(e) => setDonorEmailOverride(e.target.value)}
                          className="h-11"
                        />
                      </div>
                    )}
                    <Textarea
                      placeholder="Leave a message (optional)"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      rows={2}
                      className="resize-none"
                    />
                  </div>
                </div>

                <Button
                  className="h-12 w-full text-base font-semibold tabular-nums"
                  size="lg"
                  onClick={handleProceed}
                  disabled={displayAmount < 1}
                >
                  Donate {displayAmount > 0 ? `${displayAmount.toLocaleString()} ${CURRENCY}` : ''}
                  <ChevronRight className="size-5" />
                </Button>

                <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Lock className="size-3.5" /> Encrypted payment
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Shield className="size-3.5" /> Protected checkout
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CreditCard className="size-3.5" /> Visa &amp; Mastercard
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <PublicOrgFooter />
      </div>
    </BrandColorWrapper>
  );
}
