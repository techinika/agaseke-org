'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, XCircle, Loader2, ArrowLeft, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { WORKERS } from '@/lib/workers';

interface SubscriptionReturnClientProps {
  slug: string;
  orderId: string;
}

export function SubscriptionReturnClient({ slug, orderId }: SubscriptionReturnClientProps) {
  const router = useRouter();
  const [status, setStatus] = useState<'checking' | 'success' | 'failed' | 'processing'>('checking');
  const [errorMessage, setErrorMessage] = useState('');
  const [finalized, setFinalized] = useState(false);
  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (!orderId || finalized) return;

    cancelledRef.current = false;
    let pollCount = 0;
    const MAX_POLL = 12;

    async function checkAndFinalize() {
      try {
        const res = await fetch(`${WORKERS.payments.url}/finalize`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-API-Key': WORKERS.payments.apiKey,
          },
          body: JSON.stringify({ depositId: orderId }),
        });
        const data = await res.json();

        if (cancelledRef.current) return;

        if (data.status === 'completed') {
          setStatus('success');
          setFinalized(true);
          return;
        }

        if (data.status === 'failed') {
          setStatus('failed');
          setErrorMessage(data.failureReason || 'Payment was declined.');
          setFinalized(true);
          return;
        }

        if (data.status === 'not_found') {
          setStatus('failed');
          setErrorMessage('Payment session expired or not found.');
          setFinalized(true);
          return;
        }

        setStatus('processing');
        pollCount++;
        if (pollCount < MAX_POLL) {
          pollRef.current = setTimeout(checkAndFinalize, 5000);
        } else {
          setFinalized(true);
        }
      } catch {
        if (!cancelledRef.current) {
          setStatus('processing');
          pollCount++;
          if (pollCount < MAX_POLL) {
            pollRef.current = setTimeout(checkAndFinalize, 5000);
          } else {
            setFinalized(true);
          }
        }
      }
    }

    checkAndFinalize();

    return () => {
      cancelledRef.current = true;
      if (pollRef.current) clearTimeout(pollRef.current);
    };
  }, [orderId, finalized]);

  return (
    <div className="mx-auto max-w-lg px-4 py-14">
      {status === 'checking' && (
        <Card className="text-center">
          <CardHeader>
            <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-xl border border-border/70 bg-muted/40">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
            <CardTitle className="font-display text-2xl">Verifying payment</CardTitle>
            <CardDescription>Please wait while we confirm your subscription payment...</CardDescription>
          </CardHeader>
        </Card>
      )}

      {status === 'success' && (
        <Card className="text-center">
          <CardHeader>
            <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-xl border border-success/30 bg-success/10">
              <CheckCircle2 className="size-6 text-success" />
            </div>
            <CardTitle className="font-display text-2xl">Subscription updated</CardTitle>
            <CardDescription>Your plan is now active.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Thank you for subscribing. Your updated capacity and reduced fee rate are active immediately.
            </p>
            <Button onClick={() => router.push(`/org/${slug}/subscription`)}>
              Back to subscription
            </Button>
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
              Your payment is being confirmed. This usually takes a moment.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => router.push(`/org/${slug}/subscription`)}>
              Back to subscription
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
            <p className="text-sm text-muted-foreground">Please try again or use a different card.</p>
            <div className="flex justify-center gap-3">
              <Button variant="outline" onClick={() => router.push(`/org/${slug}/subscription`)}>
                <ArrowLeft className="size-4" />
                Try again
              </Button>
              <Button onClick={() => router.push(`/org/${slug}/dashboard`)}>
                Go to dashboard
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
