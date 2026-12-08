'use client';

import { useState, useMemo } from 'react';
import { Search, Users, Filter, Download, Printer } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/shared/empty-state';
import {
  PrintPreviewDialog,
  toPrintableOrg,
  type PrintableDocumentData,
} from '@/components/shared/printable-document';
import { OrgMember, Tier, Membership } from '@/types/membership';
import type { Organization } from '@/types/organization';
import { format } from 'date-fns';
import { CURRENCY } from '@/lib/constants';
import { downloadCsv } from '@/lib/export-csv';
import { toast } from 'sonner';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface MemberTableProps {
  members: OrgMember[];
  tiers: Tier[];
  memberships: Membership[];
  isLoading: boolean;
  org?: Organization | null;
}

export function MemberTable({ members, tiers, memberships, isLoading, org }: MemberTableProps) {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const [printDoc, setPrintDoc] = useState<PrintableDocumentData | null>(null);

  const tierMap = useMemo(() => {
    return new Map(tiers.map((t) => [t.id, t]));
  }, [tiers]);

  const membershipMap = useMemo(() => {
    return new Map(memberships.map((m) => [m.userId, m]));
  }, [memberships]);

  const filtered = useMemo(() => {
    return members.filter((m) => {
      const matchesSearch = m.displayName.toLowerCase().includes(search.toLowerCase());
      const matchesTier = tierFilter === 'all' || m.tierId === tierFilter;
      return matchesSearch && matchesTier;
    });
  }, [members, search, tierFilter]);

  function handleExportCsv() {
    if (filtered.length === 0) {
      toast.error('No members to export.');
      return;
    }
    downloadCsv(
      `${org?.slug || 'org'}-members-${format(new Date(), 'yyyy-MM-dd')}`,
      ['Member Name', 'Tier', 'Status', 'Joined Date', 'Renewal Date'],
      filtered.map((member) => {
        const membership = membershipMap.get(member.userId);
        const tier = tierMap.get(member.tierId);
        return [
          member.displayName,
          tier?.name || 'Unknown',
          membership?.status || member.status || 'Unknown',
          member.joinedAt?.toDate ? format(member.joinedAt.toDate(), 'yyyy-MM-dd') : '',
          membership?.renewsAt?.toDate ? format(membership.renewsAt.toDate(), 'yyyy-MM-dd') : '',
        ];
      })
    );
    toast.success('Member roster exported as CSV');
  }

  function handlePrintRoster() {
    const orgMeta = toPrintableOrg(org);
    const activeCount = filtered.filter((m) => (membershipMap.get(m.userId)?.status || m.status) === 'active').length;
    setPrintDoc({
      docType: 'Member Roster Report',
      docNumber: `MBR-RPT-${format(new Date(), 'yyyyMMdd')}`,
      issuedAt: format(new Date(), 'MMM d, yyyy'),
      subtitle:
        tierFilter === 'all'
          ? `Organization directory (${filtered.length} members)`
          : `Filtered by tier: ${tierMap.get(tierFilter)?.name || 'Selected tier'} (${filtered.length} members)`,
      org: orgMeta,
      summaryMetrics: [
        { label: 'Total Listed', value: filtered.length.toLocaleString() },
        { label: 'Active Members', value: activeCount.toLocaleString(), tone: 'success' },
        { label: 'Membership Tiers', value: tiers.length.toLocaleString() },
        { label: 'Total Roster', value: members.length.toLocaleString() },
      ],
      table: {
        title: 'Member Directory',
        columns: [
          { label: 'Member' },
          { label: 'Tier' },
          { label: 'Status' },
          { label: 'Joined' },
          { label: 'Renewal' },
        ],
        rows: filtered.map((member) => {
          const membership = membershipMap.get(member.userId);
          const tier = tierMap.get(member.tierId);
          return [
            member.displayName,
            tier?.name || 'Unknown',
            membership?.status || member.status || 'Unknown',
            member.joinedAt?.toDate ? format(member.joinedAt.toDate(), 'MMM d, yyyy') : '-',
            membership?.renewsAt?.toDate ? format(membership.renewsAt.toDate(), 'MMM d, yyyy') : '-',
          ];
        }),
      },
    });
  }

  function handlePrintInvoice(member: OrgMember) {
    const membership = membershipMap.get(member.userId);
    const tier = tierMap.get(member.tierId);
    const orgMeta = toPrintableOrg(org);
    const joined = member.joinedAt?.toDate ? format(member.joinedAt.toDate(), 'MMM d, yyyy') : format(new Date(), 'MMM d, yyyy');
    const renewal = membership?.renewsAt?.toDate ? format(membership.renewsAt.toDate(), 'MMM d, yyyy') : '—';
    const price = membership?.amount ?? tier?.price ?? 0;

    setPrintDoc({
      docType: 'Membership Invoice',
      docNumber: `MBR-${(member.depositId || membership?.depositId || member.membershipId || member.userId).slice(0, 12).toUpperCase()}`,
      issuedAt: joined,
      status: membership?.status || member.status || 'active',
      org: orgMeta,
      billTo: {
        label: 'Member',
        name: member.displayName,
        meta: [`Member ID: ${member.userId}`],
      },
      metadata: [
        { label: 'Membership Tier', value: tier?.name || membership?.tierName || 'Standard' },
        { label: 'Billing Cycle', value: tier?.billingCycle === 'one_time' ? 'One-time' : tier?.billingCycle || 'Annual' },
        { label: 'Joined Date', value: joined },
        { label: 'Next Renewal', value: renewal },
      ],
      lineItems: [
        {
          description: `${tier?.name || 'Organization'} Membership`,
          detail: tier?.description || `Active membership with ${orgMeta.name}`,
          quantity: '1',
          amount: `${price.toLocaleString()} ${CURRENCY}`,
        },
      ],
      totals: [
        {
          label: 'Total Membership Fee',
          value: `${price.toLocaleString()} ${CURRENCY}`,
          bold: true,
        },
      ],
      notes:
        tier?.benefits && tier.benefits.length > 0
          ? [`Included benefits: ${tier.benefits.join(' · ')}`]
          : undefined,
    });
  }

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  if (members.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No members yet"
        description="Members will appear here when people join your organization."
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search members..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Select value={tierFilter} onValueChange={(v) => v && setTierFilter(v)}>
            <SelectTrigger className="min-w-[140px]">
              <Filter className="mr-2 size-4" />
              <SelectValue placeholder="All tiers" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All tiers</SelectItem>
              {tiers.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={handleExportCsv} className="whitespace-nowrap">
            <Download className="size-4" />
            Export CSV
          </Button>
          <Button variant="outline" onClick={handlePrintRoster} className="whitespace-nowrap">
            <Printer className="size-4" />
            Print roster
          </Button>
        </div>
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {filtered.map((member) => {
          const membership = membershipMap.get(member.userId);
          const tier = tierMap.get(member.tierId);
          const status = membership?.status || member.status || 'Unknown';
          return (
            <div
              key={member.userId}
              className="rounded-lg border border-border/80 bg-card p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar className="size-8 rounded-md shrink-0">
                    <AvatarFallback className="rounded-md bg-primary/10 text-xs font-semibold text-primary">
                      {member.displayName.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{member.displayName}</p>
                    <p className="text-xs text-muted-foreground">{tier?.name || 'Unknown'}</p>
                  </div>
                </div>
                <Badge
                  variant={status === 'active' ? 'default' : 'outline'}
                  className={
                    status === 'active'
                      ? 'bg-success text-success-foreground capitalize shrink-0'
                      : 'capitalize shrink-0'
                  }
                >
                  {status}
                </Badge>
              </div>
              <div className="flex items-center justify-between border-t border-border/60 pt-2">
                <div className="text-[11px] text-muted-foreground tabular-nums">
                  Joined {member.joinedAt?.toDate ? format(member.joinedAt.toDate(), 'MMM d, yyyy') : '-'}
                  {membership?.renewsAt?.toDate ? ` · Renews ${format(membership.renewsAt.toDate(), 'MMM d, yyyy')}` : ''}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handlePrintInvoice(member)}
                  className="h-8 px-2.5 text-xs whitespace-nowrap"
                >
                  <Printer className="size-3.5" />
                  Invoice
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-hidden rounded-lg border border-border/80 bg-card md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Member</TableHead>
              <TableHead>Tier</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead>Renewal</TableHead>
              <TableHead className="text-right">Document</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((member) => {
              const membership = membershipMap.get(member.userId);
              const tier = tierMap.get(member.tierId);
              const status = membership?.status || member.status || 'Unknown';
              return (
                <TableRow key={member.userId}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="size-8 rounded-md">
                        <AvatarFallback className="rounded-md bg-primary/10 text-xs font-semibold text-primary">
                          {member.displayName.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span className="font-medium">{member.displayName}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{tier?.name || 'Unknown'}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={status === 'active' ? 'default' : 'outline'}
                      className={
                        status === 'active'
                          ? 'bg-success text-success-foreground capitalize'
                          : 'capitalize'
                      }
                    >
                      {status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground tabular-nums">
                    {member.joinedAt?.toDate ? format(member.joinedAt.toDate(), 'MMM d, yyyy') : '-'}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground tabular-nums">
                    {membership?.renewsAt?.toDate
                      ? format(membership.renewsAt.toDate(), 'MMM d, yyyy')
                      : '-'}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handlePrintInvoice(member)}
                      className="whitespace-nowrap"
                    >
                      <Printer className="size-3.5" />
                      Invoice
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground tabular-nums">
        Showing {filtered.length} of {members.length} members
      </p>

      <PrintPreviewDialog document={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}
