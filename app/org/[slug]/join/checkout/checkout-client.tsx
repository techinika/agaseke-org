'use client';

import { useState, useMemo } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Loader2, ArrowLeft, Check, Users, Lock, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { OrgCheckoutLayout } from '@/components/shared/org-checkout-layout';
import { OrgNotFound } from '@/components/shared/org-not-found';
import { useActiveTiers } from '@/hooks/use-tiers';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { useAuthStore } from '@/store/auth-store';
import { useCreateMembership } from '@/hooks/use-memberships';
import { CURRENCY, COLLECTIONS, SUBCOLLECTIONS, SUBSCRIPTION_PRICING } from '@/lib/constants';
import { calculateFee } from '@/lib/fees';
import { addDocument, setDocument, queryDocuments, updateDocument } from '@/lib/firebase/firestore';
import { generateOrderId, getReturnUrl } from '@/lib/pesapal';
import { WORKERS } from '@/lib/workers';
import { toast } from 'sonner';
import { Timestamp, arrayUnion } from 'firebase/firestore';
import type { Organization } from '@/types/organization';
import type { OrgServerData } from '@/lib/firebase/server';

interface JoinCheckoutClientProps {
  slug: string;
  initialOrg: OrgServerData | null;
}

export default function JoinCheckoutClient({ slug, initialOrg }: JoinCheckoutClientProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, profile } = useAuthStore();
  const tierId = searchParams.get('tierId');

  const { data: queryOrg, isLoading: orgLoading } = useOrganizationBySlug(slug);
  const org = (queryOrg ?? initialOrg) as Organization | null | undefined;
  const { data: tiers, isLoading: tiersLoading } = useActiveTiers(org?.id ?? '');
  const createMembership = useCreateMembership(org?.id ?? '');

  const tier = useMemo(() => tiers?.find((t) => t.id === tierId), [tiers, tierId]);

  const feePayer = tier?.platformFeePayer ?? 'org';

  const feeBreakdown = useMemo(() => {
    if (!tier) return null;
    return calculateFee(tier.price, feePayer, org?.subscriptionPlan ?? 'starter');
  }, [tier, feePayer, org?.subscriptionPlan]);

  const [isProcessing, setIsProcessing] = useState(false);

  async function handlePayment() {
    if (!user || !org || !tier || !feeBreakdown) return;
    setIsProcessing(true);
    const orderId = generateOrderId();
    const isFreeTier = feeBreakdown.totalToPay <= 0;

    try {
      const plan = SUBSCRIPTION_PRICING[org.subscriptionPlan || 'starter'];
      const members = await queryDocuments(
        `${COLLECTIONS.ORGANIZATIONS}/${org.id}/${SUBCOLLECTIONS.MEMBERS}`,
      ) as Record<string, unknown>[];
      const activeMembers = members.filter((m) => m.status === 'active' || m.status === 'pending');
      if (plan.maxMembers !== Infinity && activeMembers.length >= plan.maxMembers) {
        toast.error(`This organization has reached the ${plan.label} plan limit of ${plan.maxMembers} members. Please contact the admin to upgrade.`);
        setIsProcessing(false);
        return;
      }

      const now = Timestamp.now();
      const totalToPay = feeBreakdown.totalToPay;
      const returnUrl = getReturnUrl(slug, orderId, 'membership');

      const renewsAt = tier.billingCycle === 'monthly'
        ? new Timestamp(now.seconds + 30 * 24 * 3600, 0)
        : tier.billingCycle === 'annual'
          ? new Timestamp(now.seconds + 365 * 24 * 3600, 0)
          : null;

      const initialStatus = isFreeTier ? 'active' : 'pending';

      const membershipId = await createMembership.mutateAsync({
        orgId: org.id,
        userId: user.uid,
        tierId: tier.id,
        tierName: tier.name,
        amount: totalToPay,
        depositId: orderId,
        status: initialStatus,
        startDate: now,
        renewsAt,
        autoRenew: !isFreeTier && tier.billingCycle !== 'one_time',
        createdAt: now,
      });

      await setDocument(`${COLLECTIONS.ORGANIZATIONS}/${org.id}/${SUBCOLLECTIONS.MEMBERS}/${user.uid}`, {
        userId: user.uid,
        membershipId,
        tierId: tier.id,
        status: initialStatus,
        depositId: orderId,
        joinedAt: now,
        displayName: profile?.displayName || user.displayName || 'Member',
        photoURL: profile?.photoURL || user.photoURL || null,
      });

      await updateDocument(`${COLLECTIONS.ORGANIZATIONS}/${org.id}`, {
        memberIds: arrayUnion(user.uid),
      });

      if (isFreeTier) {
        toast.success(`Welcome to ${org.name}! Your membership is now active.`);
        router.push(`/org/${slug}/my-membership`);
        return;
      }

      const txData: Record<string, unknown> = {
        orgId: org.id,
        userId: user.uid,
        amount: totalToPay,
        platformFee: feeBreakdown.platformFee,
        orgReceives: feeBreakdown.orgReceives,
        currency: 'USD',
        type: 'membership',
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
          reason: `Membership ${tier.name} for ${org.name}`,
          email: user.email || profile?.email,
          name: profile?.displayName || user.displayName || 'Member',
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

  if (!user) {
    return (
      <OrgCheckoutLayout org={org} slug={slug}>
        <div className="mx-auto max-w-lg px-4 py-12">
          <Card>
            <CardHeader className="text-center">
              <CardTitle>Sign in required</CardTitle>
              <CardDescription>You need to sign in to complete your membership.</CardDescription>
            </CardHeader>
            <CardFooter className="justify-center">
              <Button onClick={() => router.push(`/auth/login?redirect=/org/${slug}/join${tierId ? `?tierId=${tierId}` : ''}`)}>
                Sign in
              </Button>
            </CardFooter>
          </Card>
        </div>
      </OrgCheckoutLayout>
    );
  }

  if (orgLoading || tiersLoading) {
    return (
      <OrgCheckoutLayout org={org} slug={slug}>
        <div className="mx-auto max-w-lg px-4 py-12">
          <Skeleton className="h-96 rounded-xl" />
        </div>
      </OrgCheckoutLayout>
    );
  }

  if (!org) {
    return <OrgNotFound icon={Users} />;
  }

  if (!tier) {
    return (
      <OrgCheckoutLayout org={org} slug={slug}>
        <div className="mx-auto max-w-lg px-4 py-12 text-center">
          <h2 className="font-display text-2xl font-semibold">Tier not found</h2>
          <p className="mt-2 text-sm text-muted-foreground">This membership tier doesn&apos;t exist.</p>
          <Button variant="outline" className="mt-5" onClick={() => router.push(`/org/${slug}/join`)}>
            <ArrowLeft className="size-4" />
            Back to tiers
          </Button>
        </div>
      </OrgCheckoutLayout>
    );
  }

  const totalToPay = feeBreakdown?.totalToPay ?? 0;

  return (
    <OrgCheckoutLayout org={org} slug={slug}>
      <div className="mx-auto w-full max-w-lg px-4 py-10 sm:py-14">
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-border/70 bg-muted/25">
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-primary">
              Membership checkout
            </p>
            <CardTitle className="font-display text-2xl font-semibold">
              Complete your membership
            </CardTitle>
            <CardDescription>
              Joining {org.name} &middot; {tier.name}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 pt-5">
            <div className="rounded-xl border border-border/80 bg-muted/20 p-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold">{tier.name}</p>
                  <p className="text-sm text-muted-foreground">{tier.description}</p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="font-mono text-2xl font-semibold tabular-nums">
                    {totalToPay === 0 ? 'Free' : `${totalToPay.toLocaleString()} ${CURRENCY}`}
                  </p>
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
              onClick={() => router.push(`/org/${slug}/join`)}
            >
              <ArrowLeft className="size-4" />
              Choose tier
            </Button>
            <Button
              className="order-1 flex-1 tabular-nums sm:order-2"
              size="lg"
              disabled={isProcessing}
              onClick={handlePayment}
            >
              {isProcessing && <Loader2 className="size-4 animate-spin" />}
              {totalToPay === 0 ? 'Activate membership' : `Pay ${totalToPay.toLocaleString()} ${CURRENCY}`}
            </Button>
          </div>
        </Card>
      </div>
    </OrgCheckoutLayout>
  );
}
