'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, CreditCard, RefreshCw, ArrowRight, Printer } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import {
  PrintPreviewDialog,
  toPrintableOrg,
  type PrintableDocumentData,
} from '@/components/shared/printable-document';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { useAuthStore } from '@/store/auth-store';
import { useUserMembership } from '@/hooks/use-memberships';
import { useTiers } from '@/hooks/use-tiers';
import { format } from 'date-fns';
import { CURRENCY } from '@/lib/constants';

export default function MyMembershipPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, profile } = useAuthStore();
  const { data: org, isLoading: orgLoading } = useOrganizationBySlug(slug);
  const { data: membership, isLoading: membershipLoading } = useUserMembership(org?.id ?? '', user?.uid ?? '');
  const { data: tiers } = useTiers(org?.id ?? '');
  const tier = tiers?.find((t) => t.id === membership?.tierId);
  const isLoading = orgLoading || membershipLoading;
  const [printDoc, setPrintDoc] = useState<PrintableDocumentData | null>(null);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-2xl py-8 space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Sign in to view your membership</h1>
        <p className="text-sm text-muted-foreground">Access your membership status, renewal schedule, and benefits.</p>
        <Link href={`/auth/login?redirect=/org/${slug}/my-membership`}>
          <Button>Sign in</Button>
        </Link>
      </div>
    );
  }

  if (!membership || !tier) {
    return (
      <div className="mx-auto max-w-2xl py-8">
        <EmptyState
          icon={CreditCard}
          title="No active membership"
          description="You haven't joined this organization yet."
          action={
            <Link href={`/org/${slug}/join`}>
              <Button>
                View membership plans
                <ArrowRight className="ml-2 size-4" />
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  function handlePrintInvoice() {
    if (!membership || !tier || !user) return;
    const orgMeta = toPrintableOrg(org, slug);
    const amountPaid = membership.amount ?? tier.price;
    const started = membership.startDate?.toDate
      ? format(membership.startDate.toDate(), 'MMM d, yyyy')
      : format(new Date(), 'MMM d, yyyy');
    const renews = membership.renewsAt?.toDate
      ? format(membership.renewsAt.toDate(), 'MMM d, yyyy')
      : 'One-time';

    setPrintDoc({
      docType: 'Membership Invoice',
      docNumber: `MBR-${(membership.depositId || membership.id).slice(0, 12).toUpperCase()}`,
      issuedAt: started,
      status: membership.status,
      org: orgMeta,
      billTo: {
        label: 'Member',
        name: profile?.displayName || user.displayName || user.email || 'Member',
        email: user.email || undefined,
      },
      metadata: [
        { label: 'Tier', value: tier.name },
        { label: 'Billing Cycle', value: tier.billingCycle === 'one_time' ? 'One-time' : tier.billingCycle },
        { label: 'Member Since', value: started },
        { label: 'Next Renewal', value: renews },
      ],
      lineItems: [
        {
          description: `${tier.name} Membership — ${orgMeta.name}`,
          detail: tier.description || 'Organization membership dues',
          quantity: '1',
          amount: `${amountPaid.toLocaleString()} ${CURRENCY}`,
        },
      ],
      totals: [
        {
          label: 'Total Membership Dues',
          value: `${amountPaid.toLocaleString()} ${CURRENCY}`,
          bold: true,
        },
      ],
      notes:
        tier.benefits.length > 0
          ? [`Included benefits: ${tier.benefits.join(' · ')}`]
          : undefined,
    });
  }

  return (
    <div className="mx-auto max-w-2xl py-8 space-y-8">
      <PageHeader
        eyebrow="Membership"
        title="My Membership"
        description={org?.name || undefined}
        action={
          <Button variant="outline" size="sm" onClick={handlePrintInvoice} className="whitespace-nowrap">
            <Printer className="size-4" />
            Print invoice
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="font-display text-xl">{tier.name}</CardTitle>
              <CardDescription>{org?.name}</CardDescription>
            </div>
            <Badge
              className={
                membership.status === 'active'
                  ? 'bg-success text-success-foreground capitalize'
                  : membership.status === 'expired'
                    ? 'bg-destructive text-destructive-foreground capitalize'
                    : 'capitalize'
              }
            >
              {membership.status}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-2 divide-x divide-y overflow-hidden rounded-lg border border-border/80 bg-muted/20">
            <div className="p-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Price</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                {tier.price.toLocaleString()} {CURRENCY}
                <span className="font-sans text-xs font-normal text-muted-foreground">
                  /{tier.billingCycle === 'one_time' ? 'once' : tier.billingCycle}
                </span>
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Member since</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                {format(membership.startDate.toDate(), 'MMM d, yyyy')}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Renewal date</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                {membership.renewsAt ? format(membership.renewsAt.toDate(), 'MMM d, yyyy') : '—'}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Auto-renew</p>
              <p className="mt-1 flex items-center gap-1.5 text-lg font-semibold">
                <RefreshCw className="size-4 text-muted-foreground" />
                {membership.autoRenew ? 'Enabled' : 'Disabled'}
              </p>
            </div>
          </div>

          {tier.benefits.length > 0 && (
            <div className="space-y-3 border-t pt-5">
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                Included Benefits
              </p>
              <div className="space-y-2.5">
                {tier.benefits.map((benefit, i) => (
                  <div key={i} className="flex items-start gap-2.5 text-sm">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                    <span>{benefit}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <PrintPreviewDialog document={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}
