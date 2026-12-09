'use client';

import { useState, useMemo } from 'react';
import { Search, Heart, Download, Printer } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/shared/empty-state';
import {
  PrintPreviewDialog,
  toPrintableOrg,
  type PrintableDocumentData,
} from '@/components/shared/printable-document';
import { Donation } from '@/types/donation';
import type { Organization } from '@/types/organization';
import { format } from 'date-fns';
import { CURRENCY } from '@/lib/constants';
import { downloadCsv } from '@/lib/export-csv';
import { toast } from 'sonner';

interface DonationTableProps {
  donations: Donation[];
  isLoading: boolean;
  org?: Organization | null;
}

const frequencyLabels: Record<string, string> = {
  one_time: 'One-time',
  monthly: 'Monthly',
  annual: 'Annual',
};

export function DonationTable({ donations, isLoading, org }: DonationTableProps) {
  const [search, setSearch] = useState('');
  const [printDoc, setPrintDoc] = useState<PrintableDocumentData | null>(null);

  const totals = useMemo(() => {
    return donations.reduce(
      (acc, d) => ({
        total: acc.total + d.amount,
        oneTime: acc.oneTime + (d.frequency === 'one_time' ? d.amount : 0),
        monthly: acc.monthly + (d.frequency === 'monthly' ? d.amount : 0),
        annual: acc.annual + (d.frequency === 'annual' ? d.amount : 0),
      }),
      { total: 0, oneTime: 0, monthly: 0, annual: 0 }
    );
  }, [donations]);

  const filtered = useMemo(() => {
    if (!search) return donations;
    const q = search.toLowerCase();
    return donations.filter(
      (d) =>
        d.donorName.toLowerCase().includes(q) ||
        (d.donorEmail && d.donorEmail.toLowerCase().includes(q)) ||
        (d.campaignName && d.campaignName.toLowerCase().includes(q))
    );
  }, [donations, search]);

  function handleExportCsv() {
    if (filtered.length === 0) {
      toast.error('No donations to export.');
      return;
    }
    downloadCsv(
      `${org?.slug || 'org'}-donations-${format(new Date(), 'yyyy-MM-dd')}`,
      ['Date', 'Donor Name', 'Donor Email', 'Campaign', 'Amount', 'Currency', 'Frequency', 'Status'],
      filtered.map((d) => [
        d.createdAt?.toDate ? format(d.createdAt.toDate(), 'yyyy-MM-dd HH:mm') : '',
        d.donorName,
        d.donorEmail || '',
        d.campaignName || 'General fund',
        d.amount,
        CURRENCY,
        frequencyLabels[d.frequency] || d.frequency,
        d.status,
      ])
    );
    toast.success('Donations exported as CSV');
  }

  function handlePrintReport() {
    const orgMeta = toPrintableOrg(org);
    const filteredTotal = filtered.reduce((sum, d) => sum + d.amount, 0);
    setPrintDoc({
      docType: 'Donations Report',
      docNumber: `DON-RPT-${format(new Date(), 'yyyyMMdd')}`,
      issuedAt: format(new Date(), 'MMM d, yyyy'),
      subtitle: search
        ? `Filtered supporter contributions matching "${search}" (${filtered.length} records)`
        : `Supporter contributions summary (${filtered.length} records)`,
      org: orgMeta,
      summaryMetrics: [
        { label: 'Report Total', value: `${filteredTotal.toLocaleString()} ${CURRENCY}`, tone: 'success' },
        { label: 'One-Time Gifts', value: `${totals.oneTime.toLocaleString()} ${CURRENCY}` },
        { label: 'Recurring Pledges', value: `${(totals.monthly + totals.annual).toLocaleString()} ${CURRENCY}` },
        { label: 'Contributions', value: filtered.length.toLocaleString() },
      ],
      table: {
        title: 'Supporter Ledger',
        columns: [
          { label: 'Date' },
          { label: 'Donor' },
          { label: 'Campaign' },
          { label: 'Frequency' },
          { label: 'Amount', align: 'right' },
        ],
        rows: filtered.map((d) => [
          d.createdAt?.toDate ? format(d.createdAt.toDate(), 'MMM d, yyyy') : '-',
          d.donorEmail ? `${d.donorName} (${d.donorEmail})` : d.donorName,
          d.campaignName || 'General fund',
          frequencyLabels[d.frequency] || d.frequency,
          `${d.amount.toLocaleString()} ${CURRENCY}`,
        ]),
      },
    });
  }

  function handlePrintReceipt(donation: Donation) {
    const orgMeta = toPrintableOrg(org);
    const issued = donation.createdAt?.toDate
      ? format(donation.createdAt.toDate(), 'MMM d, yyyy')
      : format(new Date(), 'MMM d, yyyy');
    const fee = donation.platformFee ?? 0;

    setPrintDoc({
      docType: 'Contribution Receipt',
      docNumber: `DON-${(donation.depositId || donation.id).slice(0, 12).toUpperCase()}`,
      issuedAt: issued,
      status: donation.status,
      org: orgMeta,
      billTo: {
        label: 'Supporter',
        name: donation.donorName || 'Anonymous Supporter',
        email: donation.donorEmail || undefined,
      },
      metadata: [
        { label: 'Campaign', value: donation.campaignName || 'General fund' },
        { label: 'Frequency', value: frequencyLabels[donation.frequency] || donation.frequency },
        { label: 'Reference', value: donation.depositId || donation.id },
        { label: 'Currency', value: CURRENCY },
      ],
      lineItems: [
        {
          description: `Charitable Contribution — ${donation.campaignName || 'General fund'}`,
          detail: `${frequencyLabels[donation.frequency] || donation.frequency} gift to ${orgMeta.name}`,
          quantity: '1',
          amount: `${donation.amount.toLocaleString()} ${CURRENCY}`,
        },
      ],
      totals: [
        ...(fee > 0
          ? [
              { label: 'Processing / Platform Fee', value: `${fee.toLocaleString()} ${CURRENCY}` },
              {
                label: 'Net to Organization',
                value: `${(donation.orgReceives ?? donation.amount).toLocaleString()} ${CURRENCY}`,
              },
            ]
          : []),
        {
          label: 'Total Contribution',
          value: `${donation.amount.toLocaleString()} ${CURRENCY}`,
          bold: true,
        },
      ],
      notes: [
        ...(donation.message ? [`Donor message: "${donation.message}"`] : []),
        `Thank you for supporting ${orgMeta.name}. Please retain this receipt for your personal records.`,
      ],
    });
  }

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  if (donations.length === 0) {
    return (
      <EmptyState
        icon={Heart}
        title="No donations yet"
        description="Donations from your supporters will appear here."
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 divide-y overflow-hidden rounded-lg border border-border/80 bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {([
          { label: 'Total Collected', value: totals.total },
          { label: 'One-time Gifts', value: totals.oneTime },
          { label: 'Recurring Pledges', value: totals.monthly + totals.annual },
        ] as const).map((stat) => (
          <div key={stat.label} className="p-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
              {stat.label}
            </p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums">
              {stat.value.toLocaleString()} {CURRENCY}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by donor name, email, or campaign..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExportCsv} className="whitespace-nowrap">
            <Download className="size-4" />
            Export CSV
          </Button>
          <Button variant="outline" onClick={handlePrintReport} className="whitespace-nowrap">
            <Printer className="size-4" />
            Print report
          </Button>
        </div>
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {filtered.map((donation) => (
          <div
            key={donation.id}
            className="rounded-lg border border-border/80 bg-card p-3.5 space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-medium">{donation.donorName}</p>
                {donation.donorEmail && (
                  <p className="truncate text-xs text-muted-foreground">{donation.donorEmail}</p>
                )}
              </div>
              <Badge
                variant={donation.status === 'active' ? 'default' : 'outline'}
                className={
                  donation.status === 'active'
                    ? 'bg-success text-success-foreground capitalize shrink-0'
                    : donation.status === 'cancelled'
                      ? 'bg-destructive/10 text-destructive capitalize shrink-0'
                      : 'capitalize shrink-0'
                }
              >
                {donation.status}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground truncate">
              {donation.campaignName || 'General fund'} · {frequencyLabels[donation.frequency] || donation.frequency}
            </p>
            {donation.message && (
              <p className="line-clamp-2 text-xs italic text-muted-foreground">
                &ldquo;{donation.message}&rdquo;
              </p>
            )}
            <div className="flex items-center justify-between border-t border-border/60 pt-2">
              <div>
                <p className="font-mono text-sm font-semibold tabular-nums">
                  {donation.amount.toLocaleString()} {CURRENCY}
                </p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {donation.createdAt?.toDate ? format(donation.createdAt.toDate(), 'MMM d, yyyy') : '-'}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handlePrintReceipt(donation)}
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
      <div className="hidden overflow-hidden rounded-lg border border-border/80 bg-card md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Donor</TableHead>
              <TableHead>Campaign</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Frequency</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Receipt</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((donation) => (
              <TableRow key={donation.id}>
                <TableCell>
                  <div>
                    <p className="font-medium">{donation.donorName}</p>
                    {donation.donorEmail && (
                      <p className="text-xs text-muted-foreground">{donation.donorEmail}</p>
                    )}
                    {donation.message && (
                      <p className="mt-0.5 max-w-xs truncate text-xs italic text-muted-foreground" title={donation.message}>
                        &ldquo;{donation.message}&rdquo;
                      </p>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-sm">{donation.campaignName || 'General fund'}</TableCell>
                <TableCell className="font-mono font-medium tabular-nums">
                  {donation.amount.toLocaleString()} {CURRENCY}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {frequencyLabels[donation.frequency] || donation.frequency}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={donation.status === 'active' ? 'default' : 'outline'}
                    className={
                      donation.status === 'active'
                        ? 'bg-success text-success-foreground capitalize'
                        : donation.status === 'cancelled'
                          ? 'bg-destructive/10 text-destructive capitalize'
                          : 'capitalize'
                    }
                  >
                    {donation.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground tabular-nums">
                  {donation.createdAt?.toDate ? format(donation.createdAt.toDate(), 'MMM d, yyyy') : '-'}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handlePrintReceipt(donation)}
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

      <p className="text-xs text-muted-foreground tabular-nums">
        Showing {filtered.length} of {donations.length} donations
      </p>

      <PrintPreviewDialog document={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}
