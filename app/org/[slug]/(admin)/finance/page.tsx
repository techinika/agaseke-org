'use client';

import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';
import { useState, useMemo } from 'react';
import {
  Wallet,
  TrendingUp,
  RefreshCw,
  Activity,
  Receipt,
  CheckCircle2,
  Clock,
  XCircle,
  Banknote,
  Printer,
  Download,
} from 'lucide-react';
import { format } from 'date-fns';
import { Timestamp } from 'firebase/firestore';
import { PageHeader } from '@/components/shared/page-header';
import { StatCard, StatCardGrid } from '@/components/shared/stat-card';
import { QueryErrorBanner } from '@/components/shared/query-error-banner';
import {
  PrintPreviewDialog,
  toPrintableOrg,
  type PrintableDocumentData,
} from '@/components/shared/printable-document';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/shared/empty-state';
import { useTransactions } from '@/hooks/use-transactions';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { useMemberships } from '@/hooks/use-memberships';
import { useRequestWithdrawal, usePendingWithdrawals, useWithdrawals } from '@/hooks/use-withdrawals';
import { CURRENCY, TXN_STATUSES, MIN_WITHDRAWAL_AMOUNT } from '@/lib/constants';
import { downloadCsv } from '@/lib/export-csv';
import { useAuthStore } from '@/store/auth-store';
import { toast } from 'sonner';
import type { Transaction } from '@/types/transaction';
import type { Withdrawal } from '@/types/withdrawal';

const FinanceCharts = dynamic(
  () => import('@/components/donations/finance-charts').then((m) => m.FinanceCharts),
  {
    ssr: false,
    loading: () => (
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-84 rounded-xl" />
        <Skeleton className="h-84 rounded-xl" />
      </div>
    ),
  }
);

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
  const { data: org, isError: orgError, refetch: refetchOrg } = useOrganizationBySlug(slug);
  const orgId = org?.id ?? '';
  const { data: transactions, isError: txnError, refetch: refetchTxns } = useTransactions(orgId);
  const { data: memberships, isError: membershipsError, refetch: refetchMemberships } = useMemberships(orgId);
  const { data: withdrawals, isError: withdrawalsError, refetch: refetchWithdrawals } = useWithdrawals(orgId);
  const { data: pendingWithdrawals } = usePendingWithdrawals(orgId);
  const hasError = orgError || txnError || membershipsError || withdrawalsError;
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [printDoc, setPrintDoc] = useState<PrintableDocumentData | null>(null);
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

  function handleExportCsv() {
    if (filtered.length === 0) {
      toast.error('No transactions to export.');
      return;
    }
    downloadCsv(
      `${slug || 'org'}-finance-ledger-${format(new Date(), 'yyyy-MM-dd')}`,
      ['Date', 'Reference', 'Type', 'Gross Amount', 'Platform Fee', 'Net Org', 'Currency', 'Method', 'Status'],
      filtered.map((t) => [
        t.createdAt?.toDate ? format(t.createdAt.toDate(), 'yyyy-MM-dd HH:mm') : '',
        t.depositId || t.id,
        t.type,
        t.amount,
        t.platformFee ?? 0,
        t.type === 'subscription' ? 0 : (t.orgReceives ?? t.amount),
        t.currency || CURRENCY,
        t.paymentMethod === 'pesapal_card' ? 'Card' : t.paymentMethod,
        t.status,
      ])
    );
    toast.success('Ledger exported as CSV');
  }

  function handlePrintLedgerReport() {
    const orgMeta = toPrintableOrg(org, slug);
    setPrintDoc({
      docType: 'Financial Ledger Report',
      docNumber: `FIN-${format(new Date(), 'yyyyMMdd-HHmm')}`,
      issuedAt: format(new Date(), 'MMM d, yyyy'),
      subtitle:
        statusFilter === 'all'
          ? `Complete ledger statement (${filtered.length} transactions)`
          : `Filtered ledger statement — ${statusLabels[statusFilter] || statusFilter} (${filtered.length} transactions)`,
      org: orgMeta,
      summaryMetrics: [
        { label: 'Net Settled', value: `${revenueStats.totalRevenue.toLocaleString()} ${CURRENCY}`, tone: 'success' },
        { label: 'Donations Net', value: `${revenueStats.donationRevenue.toLocaleString()} ${CURRENCY}` },
        { label: 'Memberships Net', value: `${revenueStats.membershipRevenue.toLocaleString()} ${CURRENCY}` },
        { label: 'Available Payout', value: `${availableForWithdrawal.toLocaleString()} ${CURRENCY}` },
      ],
      table: {
        title: 'Transaction Register',
        columns: [
          { label: 'Date' },
          { label: 'Type' },
          { label: 'Method' },
          { label: 'Status' },
          { label: 'Gross', align: 'right' },
          { label: 'Net Org', align: 'right' },
        ],
        rows: filtered.map((txn) => [
          txn.createdAt?.toDate ? format(txn.createdAt.toDate(), 'MMM d, yyyy') : '-',
          txn.type.charAt(0).toUpperCase() + txn.type.slice(1),
          txn.paymentMethod === 'pesapal_card' ? 'Card' : txn.paymentMethod,
          statusLabels[txn.status] || txn.status,
          `${txn.amount.toLocaleString()} ${CURRENCY}`,
          txn.type === 'subscription'
            ? '-'
            : `${(txn.orgReceives ?? txn.amount).toLocaleString()} ${CURRENCY}`,
        ]),
      },
      notes: [
        `Completed transactions: ${txnStats.completed} · Pending: ${txnStats.pending} · Failed: ${txnStats.failed}`,
        `Total withdrawn / pending payouts: ${withdrawnTotal.toLocaleString()} ${CURRENCY}`,
      ],
    });
  }

  function handlePrintTransaction(txn: Transaction) {
    const orgMeta = toPrintableOrg(org, slug);
    const issued = txn.createdAt?.toDate ? format(txn.createdAt.toDate(), 'MMM d, yyyy') : format(new Date(), 'MMM d, yyyy');
    const fee = txn.platformFee ?? 0;
    const netOrg = txn.type === 'subscription' ? txn.amount : (txn.orgReceives ?? txn.amount);

    setPrintDoc({
      docType: txn.type === 'subscription' ? 'Subscription Invoice' : 'Transaction Receipt',
      docNumber: `TXN-${(txn.depositId || txn.id).slice(0, 12).toUpperCase()}`,
      issuedAt: issued,
      status: statusLabels[txn.status] || txn.status,
      org: orgMeta,
      metadata: [
        { label: 'Reference', value: txn.depositId || txn.id },
        { label: 'Type', value: txn.type.charAt(0).toUpperCase() + txn.type.slice(1) },
        { label: 'Payment Method', value: txn.paymentMethod === 'pesapal_card' ? 'Card (PesaPal)' : txn.paymentMethod },
        { label: 'Currency', value: txn.currency || CURRENCY },
      ],
      lineItems: [
        {
          description: `${txn.type.charAt(0).toUpperCase() + txn.type.slice(1)} Settlement`,
          detail: txn.billingCycle ? `Billing cycle: ${txn.billingCycle}` : `Reference ID: ${txn.referenceId || txn.id}`,
          quantity: '1',
          amount: `${txn.amount.toLocaleString()} ${txn.currency || CURRENCY}`,
        },
      ],
      totals: [
        { label: 'Gross Amount', value: `${txn.amount.toLocaleString()} ${txn.currency || CURRENCY}` },
        ...(fee > 0
          ? [{ label: 'Platform Fee', value: `${fee.toLocaleString()} ${txn.currency || CURRENCY}` }]
          : []),
        {
          label: txn.type === 'subscription' ? 'Total Charged' : 'Net Organization Settlement',
          value: `${netOrg.toLocaleString()} ${txn.currency || CURRENCY}`,
          bold: true,
        },
      ],
      notes: txn.failureReason ? [`Failure note: ${txn.failureReason}`] : undefined,
    });
  }

  function handlePrintWithdrawal(w: Withdrawal) {
    const orgMeta = toPrintableOrg(org, slug);
    const requested = w.requestedAt?.toDate ? format(w.requestedAt.toDate(), 'MMM d, yyyy') : format(new Date(), 'MMM d, yyyy');
    setPrintDoc({
      docType: 'Bank Payout Voucher',
      docNumber: `WDR-${w.id.slice(0, 10).toUpperCase()}`,
      issuedAt: requested,
      status: w.status,
      org: orgMeta,
      billTo: {
        label: 'Beneficiary Bank Account',
        name: w.bankDetails?.accountName || org?.name || 'Organization Account',
        meta: [
          `Bank: ${w.bankDetails?.bankName || '-'}`,
          `Account #: ${w.bankDetails?.accountNumber || '-'}`,
          `SWIFT/BIC: ${w.bankDetails?.swiftCode || '-'}`,
          ...(w.bankDetails?.bankAddress ? [w.bankDetails.bankAddress] : []),
        ],
      },
      metadata: [
        { label: 'Voucher ID', value: w.id },
        { label: 'Requested Date', value: requested },
        { label: 'Settlement Currency', value: CURRENCY },
        { label: 'Processing Window', value: '5 working days' },
      ],
      lineItems: [
        {
          description: 'Organization Net Balance Payout Request',
          detail: `Disbursement to ${w.bankDetails?.bankName || 'registered bank account'}`,
          quantity: '1',
          amount: `${w.amount.toLocaleString()} ${CURRENCY}`,
        },
      ],
      totals: [
        {
          label: 'Total Payout Amount',
          value: `${w.amount.toLocaleString()} ${CURRENCY}`,
          bold: true,
        },
      ],
    });
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Ledger & Payouts"
        title="Finance"
        description="Net settled revenue, bank payouts, and full transaction ledger"
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={handleExportCsv} className="whitespace-nowrap">
              <Download className="size-4" />
              Export CSV
            </Button>
            <Button size="sm" onClick={handlePrintLedgerReport} className="whitespace-nowrap">
              <Printer className="size-4" />
              Print report
            </Button>
          </div>
        }
      />

      {hasError && (
        <QueryErrorBanner
          message="Unable to load financial ledger or withdrawal records. Please retry."
          onRetry={() => {
            refetchOrg();
            refetchTxns();
            refetchMemberships();
            refetchWithdrawals();
          }}
        />
      )}

      <StatCardGrid className="sm:grid-cols-2 lg:grid-cols-4">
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
      </StatCardGrid>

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
                className="whitespace-nowrap"
              >
                {requestWithdrawal.isPending ? (
                  <RefreshCw className="size-4 animate-spin" />
                ) : (
                  <Banknote className="size-4" />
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
            {/* Mobile cards */}
            <div className="space-y-3 md:hidden">
              {withdrawals.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border/80 bg-card p-3.5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold tabular-nums">
                        {w.amount.toLocaleString()} {CURRENCY}
                      </span>
                      <Badge
                        variant={w.status === 'completed' ? 'default' : w.status === 'failed' ? 'destructive' : 'outline'}
                        className={w.status === 'completed' ? 'bg-success text-success-foreground capitalize' : 'capitalize'}
                      >
                        {w.status}
                      </Badge>
                    </div>
                    <p className="truncate text-xs text-muted-foreground tabular-nums">
                      {w.bankDetails?.bankName || '-'} · {w.requestedAt?.toDate ? format(w.requestedAt.toDate(), 'MMM d, yyyy') : '-'}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handlePrintWithdrawal(w)}
                    className="shrink-0 whitespace-nowrap"
                  >
                    <Printer className="size-3.5" />
                    Voucher
                  </Button>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-hidden rounded-lg border border-border/80 md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Amount</TableHead>
                    <TableHead>Bank</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Requested</TableHead>
                    <TableHead className="text-right">Document</TableHead>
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
                          className={w.status === 'completed' ? 'bg-success text-success-foreground capitalize' : 'capitalize'}
                        >
                          {w.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground tabular-nums">
                        {w.requestedAt?.toDate ? format(w.requestedAt.toDate(), 'MMM d, yyyy') : '-'}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handlePrintWithdrawal(w)}
                          className="whitespace-nowrap"
                        >
                          <Printer className="size-3.5" />
                          Voucher
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      <FinanceCharts transactions={transactions ?? []} brandColor={org?.brandColor} />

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
            <>
              {/* Mobile cards */}
              <div className="space-y-3 md:hidden">
                {filtered.map((txn) => (
                  <div
                    key={txn.id}
                    className="rounded-lg border border-border/80 bg-card p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold capitalize">{txn.type}</p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {txn.createdAt?.toDate ? format(txn.createdAt.toDate(), 'MMM d, yyyy') : '-'} ·{' '}
                          {txn.paymentMethod === 'pesapal_card' ? 'Card' : txn.paymentMethod}
                        </p>
                      </div>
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
                    </div>
                    <div className="flex items-center justify-between border-t border-border/60 pt-2">
                      <div className="text-xs tabular-nums">
                        <span className="font-mono font-semibold text-sm text-foreground">
                          {txn.amount.toLocaleString()} {CURRENCY}
                        </span>
                        {txn.type !== 'subscription' && (
                          <span className="ml-2 text-muted-foreground">
                            (Net {(txn.orgReceives ?? txn.amount).toLocaleString()} {CURRENCY})
                          </span>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handlePrintTransaction(txn)}
                        className="h-8 px-2.5 text-xs whitespace-nowrap"
                      >
                        <Printer className="size-3.5" />
                        Receipt
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden overflow-hidden rounded-lg border border-border/80 md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Net Org</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Document</TableHead>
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
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handlePrintTransaction(txn)}
                            className="whitespace-nowrap"
                          >
                            <Printer className="size-3.5" />
                            Receipt
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}

          <p className="text-xs text-muted-foreground tabular-nums">
            Showing {filtered.length} of {transactions?.length ?? 0} transactions
          </p>
        </CardContent>
      </Card>

      <PrintPreviewDialog document={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}
