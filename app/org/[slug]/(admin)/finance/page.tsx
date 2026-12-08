'use client';

import { useParams } from 'next/navigation';
import { useState, useMemo } from 'react';
import { Wallet, TrendingUp, RefreshCw, Activity, Receipt, CheckCircle2, Clock, XCircle, Banknote } from 'lucide-react';
import { format } from 'date-fns';
import { Timestamp } from 'firebase/firestore';
import { PageHeader } from '@/components/shared/page-header';
import { StatCard } from '@/components/shared/stat-card';
import { FinanceCharts } from '@/components/donations/finance-charts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';
import { useTransactions } from '@/hooks/use-transactions';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { useMemberships } from '@/hooks/use-memberships';
import { useRequestWithdrawal, usePendingWithdrawals, useWithdrawals } from '@/hooks/use-withdrawals';
import { CURRENCY, TXN_STATUSES, MIN_WITHDRAWAL_AMOUNT } from '@/lib/constants';
import { useAuthStore } from '@/store/auth-store';
import { toast } from 'sonner';

const statusLabels: Record<string, string> = {
  pending: 'Pending',
  completed: 'Completed',
  failed: 'Failed',
  refunded: 'Refunded',
};

const statusIcons: Record<string, typeof Clock> = {
  pending: Clock,
  completed: CheckCircle2,
  failed: XCircle,
  refunded: XCircle,
};

function roundCents(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export default function FinancePage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: org } = useOrganizationBySlug(slug);
  const orgId = org?.id ?? '';
  const { data: transactions } = useTransactions(orgId);
  const { data: memberships } = useMemberships(orgId);
  const { data: withdrawals } = useWithdrawals(orgId);
  const { data: pendingWithdrawals } = usePendingWithdrawals(orgId);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const { user } = useAuthStore();
  const requestWithdrawal = useRequestWithdrawal(orgId);

  const revenueStats = useMemo(() => {
    const completed = (transactions ?? []).filter((t) => t.status === 'completed' && t.type !== 'subscription');
    const totalRevenue = roundCents(completed.reduce((sum, t) => sum + (t.orgReceives ?? t.amount), 0));
    const donationRevenue = roundCents(
      completed.filter((t) => t.type === 'donation').reduce((sum, t) => sum + (t.orgReceives ?? t.amount), 0)
    );
    const membershipRevenue = roundCents(
      completed.filter((t) => t.type === 'membership').reduce((sum, t) => sum + (t.orgReceives ?? t.amount), 0)
    );
    const outstandingRenewals = memberships?.filter((m) => m.status === 'active')?.length ?? 0;
    return { totalRevenue, donationRevenue, membershipRevenue, outstandingRenewals };
  }, [transactions, memberships]);

  const withdrawnTotal = useMemo(() => {
    return roundCents(
      (withdrawals ?? [])
        .filter((w) => w.status !== 'failed')
        .reduce((sum, w) => sum + w.amount, 0)
    );
  }, [withdrawals]);

  const availableForWithdrawal = useMemo(() => {
    return Math.max(0, roundCents(revenueStats.totalRevenue - withdrawnTotal));
  }, [revenueStats.totalRevenue, withdrawnTotal]);

  const txnStats = useMemo(() => {
    const all = transactions ?? [];
    return {
      total: all.length,
      completed: all.filter((t) => t.status === 'completed').length,
      pending: all.filter((t) => t.status === 'pending').length,
      failed: all.filter((t) => t.status === 'failed').length,
    };
  }, [transactions]);

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return transactions ?? [];
    return (transactions ?? []).filter((t) => t.status === statusFilter);
  }, [transactions, statusFilter]);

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
        eyebrow="Ledger & Payouts"
        title="Finance"
        description="Net settled revenue, bank payouts, and full transaction ledger"
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Net Settled Revenue"
          value={`${revenueStats.totalRevenue.toLocaleString()} ${CURRENCY}`}
          icon={Wallet}
        />
        <StatCard
          title="Donation Revenue"
          value={`${revenueStats.donationRevenue.toLocaleString()} ${CURRENCY}`}
          icon={TrendingUp}
        />
        <StatCard
          title="Membership Revenue"
          value={`${revenueStats.membershipRevenue.toLocaleString()} ${CURRENCY}`}
          icon={Activity}
        />
        <StatCard
          title="Active Memberships"
          value={revenueStats.outstandingRenewals}
          icon={RefreshCw}
        />
      </div>

      {revenueStats.totalRevenue > 0 && (
        <Card>
          <CardContent className="p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                  Available for Withdrawal
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                  {availableForWithdrawal.toLocaleString()} {CURRENCY}
                </p>
                <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                  {withdrawnTotal > 0 ? `Total settled ${revenueStats.totalRevenue.toLocaleString()} ${CURRENCY} · Withdrawn/pending ${withdrawnTotal.toLocaleString()} ${CURRENCY} · ` : ''}
                  {availableForWithdrawal < MIN_WITHDRAWAL_AMOUNT
                    ? `Minimum withdrawal is ${MIN_WITHDRAWAL_AMOUNT} ${CURRENCY}`
                    : 'Payouts process in 5 working days'}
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

      {withdrawals && withdrawals.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-lg">Withdrawal History</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-hidden rounded-lg border border-border/80">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Amount</TableHead>
                    <TableHead>Bank</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Requested</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {withdrawals.map((w) => (
                    <TableRow key={w.id}>
                      <TableCell className="font-mono font-medium tabular-nums">
                        {w.amount.toLocaleString()} {CURRENCY}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {w.bankDetails?.bankName || '-'}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={w.status === 'completed' ? 'default' : w.status === 'failed' ? 'destructive' : 'outline'}
                          className={w.status === 'completed' ? 'bg-success text-success-foreground' : 'capitalize'}
                        >
                          {w.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground tabular-nums">
                        {w.requestedAt?.toDate ? format(w.requestedAt.toDate(), 'MMM d, yyyy') : '-'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      <FinanceCharts transactions={transactions ?? []} />

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-lg">Transactions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-2 divide-y sm:grid-cols-4 sm:divide-y-0 sm:divide-x rounded-lg border border-border/80 bg-muted/20">
            <div className="p-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Total</p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums">{txnStats.total.toLocaleString()}</p>
            </div>
            <div className="p-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Completed</p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-success">{txnStats.completed.toLocaleString()}</p>
            </div>
            <div className="p-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Pending</p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">{txnStats.pending.toLocaleString()}</p>
            </div>
            <div className="p-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Failed</p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-destructive">{txnStats.failed.toLocaleString()}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant={statusFilter === 'all' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setStatusFilter('all')}
            >
              All
            </Button>
            {TXN_STATUSES.map((status) => {
              const Icon = statusIcons[status];
              return (
                <Button
                  key={status}
                  variant={statusFilter === status ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setStatusFilter(status)}
                >
                  {Icon && <Icon className="mr-1.5 size-3.5" />}
                  {statusLabels[status] || status}
                </Button>
              );
            })}
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="No transactions found"
              description={
                statusFilter === 'all'
                  ? 'Transactions from memberships and donations will appear here.'
                  : `No ${statusLabels[statusFilter]?.toLowerCase() || statusFilter} transactions.`
              }
            />
          ) : (
            <div className="overflow-hidden rounded-lg border border-border/80">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Net Org</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((txn) => (
                    <TableRow key={txn.id}>
                      <TableCell className="text-sm font-medium capitalize">
                        {txn.type}
                      </TableCell>
                      <TableCell className="font-mono font-medium tabular-nums">
                        {txn.amount.toLocaleString()} {CURRENCY}
                      </TableCell>
                      <TableCell className="font-mono text-sm text-muted-foreground tabular-nums">
                        {txn.type === 'subscription' ? '-' : `${(txn.orgReceives ?? txn.amount).toLocaleString()} ${CURRENCY}`}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            txn.status === 'completed'
                              ? 'default'
                              : txn.status === 'pending'
                                ? 'outline'
                                : 'destructive'
                          }
                          className={
                            txn.status === 'completed'
                              ? 'bg-success text-success-foreground'
                              : txn.status === 'pending'
                                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                : undefined
                          }
                        >
                          {statusLabels[txn.status] || txn.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground capitalize">
                        {txn.paymentMethod === 'pesapal_card' ? 'Card' : txn.paymentMethod}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground tabular-nums">
                        {txn.createdAt?.toDate
                          ? format(txn.createdAt.toDate(), 'MMM d, yyyy')
                          : '-'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          <p className="text-xs text-muted-foreground tabular-nums">
            Showing {filtered.length} of {transactions?.length ?? 0} transactions
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
