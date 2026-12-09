'use client';

import { useMemo } from 'react';
import { useParams } from 'next/navigation';
import { Banknote, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { QueryErrorBanner } from '@/components/shared/query-error-banner';
import { DonationTable } from '@/components/donations/donation-table';
import { ManualDonationForm } from '@/components/donations/manual-donation-form';
import { useDonations } from '@/hooks/use-donations';
import { useTransactions } from '@/hooks/use-transactions';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { useRequestWithdrawal, usePendingWithdrawals, useWithdrawals } from '@/hooks/use-withdrawals';
import { CURRENCY, MIN_WITHDRAWAL_AMOUNT } from '@/lib/constants';
import { useAuthStore } from '@/store/auth-store';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { toast } from 'sonner';
import { Timestamp } from 'firebase/firestore';

function roundCents(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export default function DonationsPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: org } = useOrganizationBySlug(slug);
  const orgId = org?.id ?? '';
  const { data: donations, isLoading, isError: donationsError, refetch: refetchDonations } = useDonations(orgId);
  const { data: transactions, isError: txnError, refetch: refetchTxns } = useTransactions(orgId);
  const { data: withdrawals, isError: withdrawalsError, refetch: refetchWithdrawals } = useWithdrawals(orgId);
  const { data: pendingWithdrawals } = usePendingWithdrawals(orgId);
  const hasError = donationsError || txnError || withdrawalsError;
  const { user } = useAuthStore();
  const requestWithdrawal = useRequestWithdrawal(orgId);

  const activeDonations = useMemo(() => donations?.filter((d) => d.status === 'active') ?? [], [donations]);
  const pendingCount = useMemo(() => donations?.filter((d) => d.status === 'pending').length ?? 0, [donations]);
  const failedCount = useMemo(() => donations?.filter((d) => d.status === 'failed').length ?? 0, [donations]);
  const pendingTotal = useMemo(
    () => roundCents(donations?.filter((d) => d.status === 'pending').reduce((s, d) => s + d.amount, 0) ?? 0),
    [donations]
  );
  const failedTotal = useMemo(
    () => roundCents(donations?.filter((d) => d.status === 'failed').reduce((s, d) => s + d.amount, 0) ?? 0),
    [donations]
  );

  const availableForWithdrawal = useMemo(() => {
    const netRevenue = (transactions ?? [])
      .filter((t) => t.status === 'completed' && t.type !== 'subscription')
      .reduce((sum, t) => sum + (t.orgReceives ?? t.amount), 0);
    const withdrawn = (withdrawals ?? [])
      .filter((w) => w.status !== 'failed')
      .reduce((sum, w) => sum + w.amount, 0);
    return Math.max(0, roundCents(netRevenue - withdrawn));
  }, [transactions, withdrawals]);

  const hasPendingWithdrawal = !!(pendingWithdrawals && pendingWithdrawals.length > 0);

  async function handleRequestWithdrawal() {
    if (!org || !user) return;
    if (!org.bankName || !org.bankAccountName || !org.bankAccountNumber || !org.swiftCode) {
      toast.error('Please add your bank details in Settings before requesting a withdrawal.');
      return;
    }
    if (availableForWithdrawal < MIN_WITHDRAWAL_AMOUNT) {
      toast.error(`Minimum withdrawal amount is ${MIN_WITHDRAWAL_AMOUNT} ${CURRENCY}.`);
      return;
    }
    try {
      await requestWithdrawal.mutateAsync({
        orgId: org.id,
        amount: availableForWithdrawal,
        requestedBy: user.uid,
        requestedAt: Timestamp.now(),
        bankDetails: {
          bankName: org.bankName,
          accountName: org.bankAccountName,
          accountNumber: org.bankAccountNumber,
          swiftCode: org.swiftCode,
          bankAddress: org.bankAddress || '',
        },
      });
      toast.success('Withdrawal request submitted. Processing takes 5 working days.');
    } catch {
      toast.error('Failed to request withdrawal');
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Fundraising"
        title="Donations"
        description="Track donor contributions and settled balances"
        action={<ManualDonationForm orgId={orgId} />}
      />

      {hasError && (
        <QueryErrorBanner
          message="Unable to load donation records. Please retry."
          onRetry={() => {
            refetchDonations();
            refetchTxns();
            refetchWithdrawals();
          }}
        />
      )}

      {(pendingCount > 0 || failedCount > 0) && (
        <div className="grid max-w-md grid-cols-2 divide-x overflow-hidden rounded-lg border border-border/80 bg-card tabular-nums">
          {pendingCount > 0 && (
            <div className="p-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Pending</p>
              <p className="mt-1 font-mono text-lg font-semibold text-amber-600 dark:text-amber-400">
                {pendingCount} gifts
              </p>
              <p className="text-xs text-muted-foreground">{pendingTotal.toLocaleString()} {CURRENCY}</p>
            </div>
          )}
          {failedCount > 0 && (
            <div className="p-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Failed</p>
              <p className="mt-1 font-mono text-lg font-semibold text-destructive">
                {failedCount} gifts
              </p>
              <p className="text-xs text-muted-foreground">{failedTotal.toLocaleString()} {CURRENCY}</p>
            </div>
          )}
        </div>
      )}

      {availableForWithdrawal > 0 && (
        <Card>
          <CardContent className="p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                  Available Payout Balance
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                  {availableForWithdrawal.toLocaleString()} {CURRENCY}
                </p>
                <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                  {availableForWithdrawal < MIN_WITHDRAWAL_AMOUNT
                    ? `Minimum withdrawal amount is ${MIN_WITHDRAWAL_AMOUNT} ${CURRENCY}`
                    : 'Withdrawals take 5 working days to process'}
                </p>
              </div>
              <Button
                onClick={handleRequestWithdrawal}
                disabled={requestWithdrawal.isPending || hasPendingWithdrawal || availableForWithdrawal < MIN_WITHDRAWAL_AMOUNT}
              >
                {requestWithdrawal.isPending ? (
                  <RefreshCw className="mr-2 size-4 animate-spin" />
                ) : (
                  <Banknote className="mr-2 size-4" />
                )}
                {hasPendingWithdrawal
                  ? 'Withdrawal pending'
                  : availableForWithdrawal < MIN_WITHDRAWAL_AMOUNT
                    ? `Min. ${MIN_WITHDRAWAL_AMOUNT} ${CURRENCY}`
                    : 'Request withdrawal'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <DonationTable donations={activeDonations} isLoading={isLoading} org={org} />
    </div>
  );
}
