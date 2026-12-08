'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { CheckCircle2, XCircle, Loader2, ArrowLeft, Clock, CreditCard, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { OrgCheckoutLayout } from '@/components/shared/org-checkout-layout';
import { OrgNotFound } from '@/components/shared/org-not-found';
import {
  PrintPreviewDialog,
  toPrintableOrg,
  type PrintableDocumentData,
} from '@/components/shared/printable-document';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { useAuthStore } from '@/store/auth-store';
import { WORKERS } from '@/lib/workers';
import { CURRENCY } from '@/lib/constants';
import type { OrgServerData } from '@/lib/firebase/server';
import type { Organization } from '@/types/organization';

interface PaymentReturnClientProps {
  slug: string;
  initialOrg: OrgServerData | null;
}

export default function PaymentReturnClient({ slug, initialOrg }: PaymentReturnClientProps) {
  const { depositId, type } = useParams<{ depositId: string; type: string }>();
  const router = useRouter();
  const { user } = useAuthStore();
  const { data: queryOrg, isLoading: orgLoading } = useOrganizationBySlug(slug);
  const org = (queryOrg ?? initialOrg) as Organization | null | undefined;

  const [status, setStatus] = useState<'checking' | 'success' | 'failed' | 'processing'>('checking');
  const [errorMessage, setErrorMessage] = useState('');
  const [finalized, setFinalized] = useState(false);
  const [printDoc, setPrintDoc] = useState<PrintableDocumentData | null>(null);
  const paymentType = type === 'membership' ? 'membership' : 'donation';

  useEffect(() => {
    if (!depositId || finalized) return;

    let cancelled = false;

    async function checkAndFinalize() {
      try {
        const res = await fetch(`${WORKERS.payments.url}/finalize`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-API-Key': WORKERS.payments.apiKey,
          },
          body: JSON.stringify({ depositId, type: paymentType }),
        });
        const data = await res.json();

        if (cancelled) return;

        if (data.status === 'completed') {
          setStatus('success');
        } else if (data.status === 'failed') {
          setStatus('failed');
          setErrorMessage(data.failureReason || 'Payment was declined.');
        } else if (data.status === 'not_found') {
          setStatus('failed');
          setErrorMessage('Payment session expired or not found.');
        } else {
          setStatus('processing');
        }
      } catch {
        if (!cancelled) setStatus('processing');
      } finally {
        if (!cancelled) setFinalized(true);
      }
    }

    checkAndFinalize();

    return () => { cancelled = true; };
  }, [depositId, finalized, paymentType]);

  if (orgLoading && !org) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  if (!org) {
    return <OrgNotFound icon={CreditCard} />;
  }

  function handlePrintReceipt() {
    const orgMeta = toPrintableOrg(org, slug);
    const today = format(new Date(), 'MMM d, yyyy');
    setPrintDoc({
      docType: paymentType === 'donation' ? 'Donation Receipt' : 'Membership Receipt',
      docNumber: `RCP-${(depositId || 'CONFIRMED').slice(0, 12).toUpperCase()}`,
      issuedAt: today,
      status: 'Confirmed',
      org: orgMeta,
      billTo: user
        ? {
            label: paymentType === 'donation' ? 'Supporter' : 'Member',
            name: user.displayName || user.email || 'Supporter',
            email: user.email || undefined,
          }
        : undefined,
      metadata: [
        { label: 'Payment Reference', value: depositId },
        { label: 'Category', value: paymentType === 'donation' ? 'Charitable Contribution' : 'Membership Dues' },
        { label: 'Method', value: 'Card (PesaPal)' },
        { label: 'Currency', value: CURRENCY },
      ],
      lineItems: [
        {
          description:
            paymentType === 'donation'
              ? `Verified Contribution to ${orgMeta.name}`
              : `Verified Membership Payment — ${orgMeta.name}`,
          detail: `Order reference ${depositId}`,
          quantity: '1',
          amount: 'Settled',
        },
      ],
      notes: [
        `Payment confirmed on ${today}. Thank you for supporting ${orgMeta.name}.`,
      ],
    });
  }

  return (
    <OrgCheckoutLayout org={org} slug={slug}>
      <div className="mx-auto max-w-lg px-4 py-14">
        {status === 'checking' && (
          <Card className="text-center">
            <CardHeader>
              <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-xl border border-border/70 bg-muted/40">
                <Loader2 className="size-6 animate-spin text-muted-foreground" />
              </div>
              <CardTitle className="font-display text-2xl">Verifying payment</CardTitle>
              <CardDescription>
                Please wait while we confirm your payment...
              </CardDescription>
            </CardHeader>
          </Card>
        )}

        {status === 'success' && (
          <Card className="text-center">
            <CardHeader>
              <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-xl border border-success/30 bg-success/10">
                <CheckCircle2 className="size-6 text-success" />
              </div>
              <CardTitle className="font-display text-2xl">Payment confirmed</CardTitle>
              <CardDescription>
                {paymentType === 'donation'
                  ? 'Thank you for your generous contribution.'
                  : 'Welcome! Your membership is now active.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {org.name} greatly appreciates your support.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Button variant="outline" onClick={handlePrintReceipt}>
                  <Printer className="size-4" />
                  Print receipt
                </Button>
                <Button onClick={() => router.push(`/org/${slug}`)}>
                  Back to {org.name}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {status === 'processing' && (
          <Card className="text-center">
            <CardHeader>
              <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-xl border border-border/70 bg-muted/40">
                <Clock className="size-6 text-muted-foreground" />
              </div>
              <CardTitle className="font-display text-2xl">Payment processing</CardTitle>
              <CardDescription>
                Your payment is being confirmed. This usually takes a moment — check back shortly.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={() => router.push(`/org/${slug}`)}>
                Back to {org.name}
              </Button>
            </CardContent>
          </Card>
        )}

        {status === 'failed' && (
          <Card className="text-center">
            <CardHeader>
              <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10">
                <XCircle className="size-6 text-destructive" />
              </div>
              <CardTitle className="font-display text-2xl">Payment failed</CardTitle>
              <CardDescription>{errorMessage || 'Something went wrong with your payment.'}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Please try again or use a different card.
              </p>
              <div className="flex justify-center gap-3">
                <Button
                  variant="outline"
                  onClick={() => router.push(`/org/${slug}/${paymentType === 'donation' ? 'donate' : 'join'}`)}
                >
                  <ArrowLeft className="size-4" />
                  Try again
                </Button>
                <Button onClick={() => router.push(`/org/${slug}`)}>
                  Back to {org.name}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <PrintPreviewDialog document={printDoc} onClose={() => setPrintDoc(null)} />
    </OrgCheckoutLayout>
  );
}
