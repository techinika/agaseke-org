'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  Users,
  Heart,
  Megaphone,
  ArrowRight,
  Wallet,
  TrendingUp,
  UserPlus,
  DollarSign,
  Calendar,
  Target,
  MessageSquare,
  Settings,
  Printer,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { StatCard } from '@/components/shared/stat-card';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { QueryErrorBanner } from '@/components/shared/query-error-banner';
import {
  PrintPreviewDialog,
  toPrintableOrg,
  type PrintableDocumentData,
} from '@/components/shared/printable-document';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { useOrgMembers } from '@/hooks/use-members';
import { useDonations } from '@/hooks/use-donations';
import { useCampaigns } from '@/hooks/use-campaigns';
import { useTransactions } from '@/hooks/use-transactions';
import { CURRENCY_SYMBOL, CURRENCY } from '@/lib/constants';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { stripHtml } from '@/lib/sanitize-html';

function roundCents(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export default function OrgDashboardPage() {
  const params = useParams();
  const slug = params.slug as string;
  const [printDoc, setPrintDoc] = useState<PrintableDocumentData | null>(null);

  const { data: org, isLoading: orgLoading, isError: orgError, refetch: refetchOrg } = useOrganizationBySlug(slug);
  const orgId = org?.id ?? '';

  const { data: members, isLoading: membersLoading, isError: membersError, refetch: refetchMembers } = useOrgMembers(orgId, 'active');
  const { data: donations, isError: donationsError, refetch: refetchDonations } = useDonations(orgId);
  const { data: campaigns, isLoading: campaignsLoading, isError: campaignsError, refetch: refetchCampaigns } = useCampaigns(orgId);
  const { data: transactions, isLoading: txnLoading, isError: txnError, refetch: refetchTxns } = useTransactions(orgId);

  const hasError = orgError || membersError || donationsError || campaignsError || txnError;

  // Compute campaign totals locally from already-loaded donations to avoid a duplicate Firestore query
  const campaignTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    (donations ?? []).forEach((d) => {
      if (d.status === 'active' && d.campaignId) {
        totals[d.campaignId] = roundCents((totals[d.campaignId] ?? 0) + (d.orgReceives ?? d.amount));
      }
    });
    return totals;
  }, [donations]);

  const stats = useMemo(() => {
    const now = new Date();
    const thisMonth = now.getMonth();
    const thisYear = now.getFullYear();

    const completedRevenueTxns = (transactions ?? []).filter(
      (t) => t.status === 'completed' && t.type !== 'subscription'
    );

    const monthlyRevenue = roundCents(
      completedRevenueTxns
        .filter((t) => {
          const d = t.createdAt?.toDate();
          return d && d.getMonth() === thisMonth && d.getFullYear() === thisYear;
        })
        .reduce((sum, t) => sum + (t.orgReceives ?? t.amount), 0)
    );

    const totalRevenue = roundCents(
      completedRevenueTxns.reduce((sum, t) => sum + (t.orgReceives ?? t.amount), 0)
    );

    const newMembersThisMonth = (members ?? []).filter((m) => {
      const d = m.joinedAt?.toDate();
      return d && d.getMonth() === thisMonth && d.getFullYear() === thisYear;
    });

    const activeDonations = (donations ?? []).filter((d) => d.status === 'active');

    return {
      memberCount: members?.length ?? 0,
      newMembersThisMonth: newMembersThisMonth.length,
      totalRevenue,
      monthlyRevenue,
      activeCampaigns: campaigns?.filter((c) => c.isActive).length ?? 0,
      totalDonations: activeDonations.length,
    };
  }, [members, donations, campaigns, transactions]);

  const activeCampaigns = useMemo(
    () => (campaigns ?? []).filter((c) => c.isActive),
    [campaigns]
  );

  const recentMembers = useMemo(
    () => (members ?? []).slice(0, 5),
    [members]
  );

  const kpisLoading = orgLoading || membersLoading || txnLoading || campaignsLoading;

  function handlePrintOverview() {
    const orgMeta = toPrintableOrg(org, slug);
    setPrintDoc({
      docType: 'Executive Overview Report',
      docNumber: `OVR-${format(new Date(), 'yyyyMMdd')}`,
      issuedAt: format(new Date(), 'MMM d, yyyy'),
      subtitle: 'Operational snapshot of membership, settled revenue, and active campaigns',
      org: orgMeta,
      summaryMetrics: [
        { label: 'Active Members', value: stats.memberCount.toLocaleString() },
        { label: 'New This Month', value: stats.newMembersThisMonth.toLocaleString() },
        {
          label: 'Monthly Net Revenue',
          value: `${CURRENCY_SYMBOL}${stats.monthlyRevenue.toLocaleString()}`,
          tone: 'success',
        },
        {
          label: 'Total Net Revenue',
          value: `${CURRENCY_SYMBOL}${stats.totalRevenue.toLocaleString()}`,
        },
      ],
      table: {
        title: 'Active Fundraising Campaigns',
        columns: [
          { label: 'Campaign' },
          { label: 'End Date' },
          { label: 'Raised', align: 'right' },
          { label: 'Goal', align: 'right' },
          { label: 'Progress', align: 'right' },
        ],
        rows: activeCampaigns.map((c) => {
          const raisedAmount = Math.max(c.raisedAmount, campaignTotals[c.id] ?? 0);
          const pct = c.goalAmount > 0 ? Math.round((raisedAmount / c.goalAmount) * 100) : 0;
          return [
            c.title,
            c.endDate?.toDate ? format(c.endDate.toDate(), 'MMM d, yyyy') : 'Ongoing',
            `${raisedAmount.toLocaleString()} ${CURRENCY}`,
            `${c.goalAmount.toLocaleString()} ${CURRENCY}`,
            `${pct}%`,
          ];
        }),
      },
      notes: [
        `Active confirmed donations recorded: ${stats.totalDonations.toLocaleString()}`,
        `Plan tier: ${(org?.subscriptionPlan || 'starter').toUpperCase()}`,
      ],
    });
  }

  const quickActions = [
    {
      href: `/org/${slug}/members`,
      icon: Users,
      title: 'Manage members',
      subtitle: 'Tiers, roster, and reminders',
    },
    {
      href: `/org/${slug}/donations`,
      icon: Heart,
      title: 'View donations',
      subtitle: 'Donor records and manual entries',
    },
    {
      href: `/org/${slug}/campaigns`,
      icon: Megaphone,
      title: 'Manage campaigns',
      subtitle: 'Targets, progress, and appeals',
    },
    {
      href: `/org/${slug}/rooms`,
      icon: MessageSquare,
      title: 'Chat rooms',
      subtitle: 'Member spaces and discussions',
    },
    {
      href: `/org/${slug}/finance`,
      icon: DollarSign,
      title: 'Finance ledger',
      subtitle: 'Net revenue and payouts',
    },
    {
      href: `/org/${slug}/settings`,
      icon: Settings,
      title: 'Settings',
      subtitle: 'Branding, bank, and email SMTP',
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Overview"
        title={org?.name || (orgLoading ? 'Loading workspace…' : 'Dashboard')}
        description="Operational snapshot of membership, fundraising, and community activity"
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={handlePrintOverview} className="whitespace-nowrap">
              <Printer className="size-4" />
              Print report
            </Button>
            <Link href={`/org/${slug}/members`}>
              <Button variant="outline" size="sm" className="whitespace-nowrap">
                <Users className="size-4" />
                Members
              </Button>
            </Link>
            <Link href={`/org/${slug}/campaigns/new`}>
              <Button size="sm" className="whitespace-nowrap">
                <Megaphone className="size-4" />
                New campaign
              </Button>
            </Link>
          </div>
        }
      />

      {hasError && (
        <QueryErrorBanner
          onRetry={() => {
            refetchOrg();
            refetchMembers();
            refetchDonations();
            refetchCampaigns();
            refetchTxns();
          }}
        />
      )}

      {kpisLoading ? (
        <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(240px,1fr))]">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(240px,1fr))]">
          <StatCard
            title="Total Members"
            value={stats.memberCount.toLocaleString()}
            icon={Users}
            description={`${stats.newMembersThisMonth} joined this month`}
          />
          <StatCard
            title="Net Revenue (Month)"
            value={`${CURRENCY_SYMBOL}${stats.monthlyRevenue.toLocaleString()}`}
            icon={Wallet}
            description={stats.monthlyRevenue === 0 ? 'Waiting for first payment' : `${CURRENCY} settled this month`}
          />
          <StatCard
            title="Total Net Revenue"
            value={`${CURRENCY_SYMBOL}${stats.totalRevenue.toLocaleString()}`}
            icon={TrendingUp}
            description={stats.totalRevenue === 0 ? 'No revenue yet' : 'Cumulative all time'}
          />
          <StatCard
            title="Active Campaigns"
            value={stats.activeCampaigns.toLocaleString()}
            icon={Megaphone}
            description={stats.activeCampaigns === 0 ? 'No active campaigns' : 'Currently accepting gifts'}
          />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {campaignsLoading ? (
            <Skeleton className="h-56 rounded-xl" />
          ) : (
            activeCampaigns.length > 0 && (
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="font-display text-lg">Active Campaigns</CardTitle>
                  <Link href={`/org/${slug}/campaigns`}>
                    <Button variant="ghost" size="sm">View all</Button>
                  </Link>
                </CardHeader>
                <CardContent>
                  <div className="divide-y divide-border/70 rounded-lg border border-border/80">
                    {activeCampaigns.slice(0, 3).map((c) => {
                      const computedRaised = campaignTotals[c.id] ?? 0;
                      const raisedAmount = Math.max(c.raisedAmount, computedRaised);
                      const progress = c.goalAmount > 0 ? Math.min((raisedAmount / c.goalAmount) * 100, 100) : 0;
                      return (
                        <Link
                          key={c.id}
                          href={`/org/${slug}/campaigns`}
                          className="block p-4 transition-colors hover:bg-muted/40"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0 flex-1">
                              <p className="font-medium truncate">{c.title}</p>
                              <p className="mt-0.5 text-sm text-muted-foreground line-clamp-1">{stripHtml(c.description)}</p>
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs font-semibold tabular-nums text-muted-foreground">
                              <Target className="size-3.5 text-primary" />
                              {Math.round(progress)}%
                            </span>
                          </div>
                          <div className="mt-3">
                            <div className="flex items-center justify-between text-xs tabular-nums text-muted-foreground">
                              <span className="font-mono font-medium text-foreground">{raisedAmount.toLocaleString()} {CURRENCY} raised</span>
                              <span>Goal: {c.goalAmount.toLocaleString()} {CURRENCY}</span>
                            </div>
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                              <div
                                className={cn(
                                  'h-full rounded-full transition-all',
                                  progress >= 100 ? 'bg-success' : 'bg-primary'
                                )}
                                style={{ width: `${Math.min(progress, 100)}%` }}
                              />
                            </div>
                          </div>
                          {c.endDate && (
                            <p className="mt-2.5 flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                              <Calendar className="size-3" />
                              Ends {format(c.endDate.toDate(), 'MMM d, yyyy')}
                            </p>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )
          )}

          <Card>
            <CardHeader>
              <CardTitle className="font-display text-lg">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-px overflow-hidden rounded-lg border border-border/80 bg-border/80 sm:grid-cols-2">
                {quickActions.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group flex items-center gap-3.5 bg-card p-4 transition-colors hover:bg-muted/40"
                  >
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <item.icon className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{item.title}</p>
                      <p className="truncate text-xs text-muted-foreground">{item.subtitle}</p>
                    </div>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="font-display text-lg">Revenue Breakdown</CardTitle>
              <Link href={`/org/${slug}/finance`}>
                <Button variant="ghost" size="sm">View ledger</Button>
              </Link>
            </CardHeader>
            <CardContent>
              {txnLoading ? (
                <Skeleton className="h-28 rounded-lg" />
              ) : stats.totalRevenue > 0 ? (
                <div className="grid gap-px overflow-hidden rounded-lg border border-border/80 bg-border/80 sm:grid-cols-2">
                  <div className="bg-card p-4">
                    <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                      This Month
                    </p>
                    <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">
                      {CURRENCY_SYMBOL}{stats.monthlyRevenue.toLocaleString()}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">Net settled in {CURRENCY}</p>
                  </div>
                  <div className="bg-card p-4">
                    <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                      All Time
                    </p>
                    <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-success">
                      {CURRENCY_SYMBOL}{stats.totalRevenue.toLocaleString()}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">Total net settled volume</p>
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon={TrendingUp}
                  title="No revenue yet"
                  description="Revenue from memberships and donations will appear here once payments clear."
                  action={
                    <Link href={`/org/${slug}/join`}>
                      <Button variant="outline" size="sm">
                        <UserPlus className="mr-2 size-4" />
                        View join page
                      </Button>
                    </Link>
                  }
                />
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-lg">Recent Members</CardTitle>
            </CardHeader>
            <CardContent>
              {membersLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-10 rounded-md" />
                  ))}
                </div>
              ) : recentMembers.length > 0 ? (
                <div className="space-y-4">
                  <div className="divide-y divide-border/70">
                    {recentMembers.map((m) => (
                      <div key={m.userId} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-semibold text-primary">
                          {m.displayName?.charAt(0)?.toUpperCase() || '?'}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{m.displayName || 'Anonymous'}</p>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {m.joinedAt?.toDate ? format(m.joinedAt.toDate(), 'MMM d, yyyy') : 'Recently'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <Link
                    href={`/org/${slug}/members`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    View all members <ArrowRight className="size-3" />
                  </Link>
                </div>
              ) : (
                <EmptyState
                  icon={Users}
                  title="No members yet"
                  description="Members will appear here when they join."
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-display text-lg">Ledger Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Confirmed donations</span>
                <span className="font-mono font-medium tabular-nums">{stats.totalDonations.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Active campaigns</span>
                <span className="font-mono font-medium tabular-nums">{stats.activeCampaigns.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">New members (month)</span>
                <span className="font-mono font-medium tabular-nums">{stats.newMembersThisMonth.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between border-t pt-3.5">
                <span className="font-medium">Total net revenue</span>
                <span className="font-mono text-lg font-bold tabular-nums text-primary">
                  {CURRENCY_SYMBOL}{stats.totalRevenue.toLocaleString()}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <PrintPreviewDialog document={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}
