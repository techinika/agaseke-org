'use client';

import { useState, useMemo } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Loader2, ArrowLeft, Heart, Lock, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { OrgCheckoutLayout } from '@/components/shared/org-checkout-layout';
import { OrgNotFound } from '@/components/shared/org-not-found';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { useAuthStore } from '@/store/auth-store';
import { useCampaigns } from '@/hooks/use-campaigns';
import { CURRENCY, COLLECTIONS } from '@/lib/constants';
import { calculateFee } from '@/lib/fees';
import { addDocument } from '@/lib/firebase/firestore';
import { generateOrderId, getReturnUrl } from '@/lib/pesapal';
import { WORKERS } from '@/lib/workers';
import { toast } from 'sonner';
import { Timestamp } from 'firebase/firestore';
import type { Organization } from '@/types/organization';
import type { OrgServerData } from '@/lib/firebase/server';

interface DonationCheckoutClientProps {
  slug: string;
  initialOrg: OrgServerData | null;
}

export default function DonationCheckoutClient({ slug, initialOrg }: DonationCheckoutClientProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuthStore();

  const { data: queryOrg, isLoading: orgLoading } = useOrganizationBySlug(slug);
  const org = (queryOrg ?? initialOrg) as Organization | null | undefined;
  const { data: campaigns } = useCampaigns(org?.id ?? '');

  const campaignId = searchParams.get('campaignId') || '';
  const campaign = useMemo(() => campaigns?.find((c) => c.id === campaignId), [campaigns, campaignId]);
  const feePayer = campaign?.platformFeePayer ?? 'org';

  const rawAmount = parseFloat(searchParams.get('amount') || '0');
  const amount = Number.isFinite(rawAmount) && rawAmount >= 1 ? Math.round(rawAmount * 100) / 100 : 0;

  const feeBreakdown = useMemo(() => {
    if (!amount) return null;
    return calculateFee(amount, feePayer, org?.subscriptionPlan ?? 'starter');
  }, [amount, feePayer, org?.subscriptionPlan]);

  const frequency = (searchParams.get('frequency') || 'one_time') as string;
  const donorName = searchParams.get('donorName') || 'Anonymous';
  const donorEmail = searchParams.get('donorEmail') || '';
  const message = searchParams.get('message') || '';

  const [isProcessing, setIsProcessing] = useState(false);

  async function handlePay() {
    if (!org || amount < 1 || !feeBreakdown) return;
    setIsProcessing(true);
    const orderId = generateOrderId();
    try {
      const now = Timestamp.now();
      const totalToPay = feeBreakdown.totalToPay;
      const returnUrl = getReturnUrl(slug, orderId, 'donation');

      await addDocument(COLLECTIONS.DONATIONS, {
        orgId: org.id,
        userId: user?.uid ?? null,
        donorName,
        donorEmail: donorEmail || null,
        campaignId: campaignId || null,
        campaignName: campaign?.title || null,
        intendedAmount: amount,
        amount: totalToPay,
        platformFee: feeBreakdown.platformFee,
        orgReceives: feeBreakdown.orgReceives,
        frequency,
        status: 'pending',
        depositId: orderId,
        nextBillingDate: frequency !== 'one_time'
          ? new Timestamp(now.seconds + (frequency === 'monthly' ? 30 : 365) * 86400, 0)
          : null,
        createdAt: now,
      });

      const txData: Record<string, unknown> = {
        orgId: org.id,
        userId: user?.uid ?? null,
        amount: totalToPay,
        platformFee: feeBreakdown.platformFee,
        orgReceives: feeBreakdown.orgReceives,
        currency: 'USD',
        type: 'donation',
        referenceId: orderId,
        depositId: orderId,
        status: 'pending',
        paymentMethod: 'pesapal_card',
        createdAt: now,
      };

      await addDocument(COLLECTIONS.TRANSACTIONS, txData);

      const res = await fetch(`${WORKERS.payments.url}/initiate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': WORKERS.payments.apiKey,
        },
        body: JSON.stringify({
          depositId: orderId,
          amount: totalToPay,
          returnUrl,
          reason: `Donation to ${org.name}${campaignId ? ` for ${campaign?.title || 'campaign'}` : ''}`,
          email: donorEmail || user?.email || undefined,
          name: donorName || 'Supporter',
          slug,
          orgName: org.name,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to initiate payment');
      }

      const { redirectUrl } = await res.json();
      window.location.href = redirectUrl;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Payment initiation failed');
      setIsProcessing(false);
    }
  }

  if (orgLoading) {
    return (
      <OrgCheckoutLayout org={org} slug={slug}>
        <div className="mx-auto max-w-lg px-4 py-12">
          <Skeleton className="h-96 rounded-xl" />
        </div>
      </OrgCheckoutLayout>
    );
  }

  if (!org) {
    return <OrgNotFound icon={Heart} />;
  }

  if (amount < 1 || !feeBreakdown) {
    return (
      <OrgCheckoutLayout org={org} slug={slug}>
        <div className="mx-auto max-w-lg px-4 py-12 text-center">
          <h2 className="font-display text-2xl font-semibold">Invalid donation amount</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Please choose a donation amount of at least 1 {CURRENCY}.
          </p>
          <Button variant="outline" className="mt-5" onClick={() => router.push(`/org/${slug}/donate`)}>
            <ArrowLeft className="size-4" />
            Choose amount
          </Button>
        </div>
      </OrgCheckoutLayout>
    );
  }

  return (
    <OrgCheckoutLayout org={org} slug={slug}>
      <div className="mx-auto w-full max-w-lg px-4 py-10 sm:py-14">
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-border/70 bg-muted/25">
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-primary">
              Donation checkout
            </p>
            <CardTitle className="font-display text-2xl font-semibold">
              Complete your donation
            </CardTitle>
            <CardDescription>Supporting {org.name}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 pt-5">
            <div className="rounded-xl border border-border/80 bg-muted/20 p-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold">
                    {frequency === 'one_time' ? 'One-time donation' : `${frequency === 'monthly' ? 'Monthly' : 'Annual'} donation`}
                  </p>
                  {campaign && (
                    <p className="mt-0.5 text-xs text-muted-foreground">Campaign: {campaign.title}</p>
                  )}
                </div>
                <div className="text-left sm:text-right">
                  <p className="font-mono text-2xl font-semibold tabular-nums">
                    {feeBreakdown.totalToPay.toLocaleString()} {CURRENCY}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/70 pt-3 text-xs text-muted-foreground">
                <span>
                  Donor: <strong className="font-medium text-foreground">{donorName}</strong>
                </span>
                {message && (
                  <>
                    <span aria-hidden="true">&middot;</span>
                    <span className="max-w-60 truncate">&ldquo;{message}&rdquo;</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center justify-center gap-5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="size-3.5" /> Encrypted checkout
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Shield className="size-3.5" /> Powered by PesaPal
              </span>
            </div>
          </CardContent>
          <div className="flex flex-col gap-3 border-t border-border/70 px-6 py-4 sm:flex-row">
            <Button
              variant="outline"
              className="order-2 sm:order-1"
              onClick={() => router.push(`/org/${slug}/donate`)}
            >
              <ArrowLeft className="size-4" />
              Edit donation
            </Button>
            <Button
              className="order-1 flex-1 tabular-nums sm:order-2"
              size="lg"
              disabled={isProcessing}
              onClick={handlePay}
            >
              {isProcessing && <Loader2 className="size-4 animate-spin" />}
              Pay {feeBreakdown.totalToPay.toLocaleString()} {CURRENCY}
            </Button>
          </div>
        </Card>
      </div>
    </OrgCheckoutLayout>
  );
}
