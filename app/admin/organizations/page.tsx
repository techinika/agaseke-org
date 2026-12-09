'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { format } from 'date-fns';
import {
  AlertCircle,
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Home,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Users,
  XCircle,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/shared/page-header';
import { StatCardGrid, StatCardItem } from '@/components/shared/stat-card';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { TopUserMenu } from '@/components/shared/top-user-menu';
import { QuorumLogo } from '@/components/shared/quorum-logo';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CURRENCY } from '@/lib/constants';
import { useAuthStore } from '@/store/auth-store';
import { getUserDocument, logOut } from '@/lib/firebase/auth';
import { useAllOrganizations, useSuperAdminUsers } from '@/hooks/use-all-organizations';
import { useAllWithdrawals, useUpdateAnyWithdrawal } from '@/hooks/use-withdrawals';
import type { Withdrawal, WithdrawalStatus } from '@/types/withdrawal';
import { toast } from 'sonner';

type AdminTab = 'organizations' | 'withdrawals' | 'admins';

export default function AdminOrganizationsPage() {
  const router = useRouter();
  const { user, profile, isLoading: authLoading, setProfile } = useAuthStore();

  const [verifiedUid, setVerifiedUid] = useState<string | null>(null);
  const [profileFetchError, setProfileFetchError] = useState<string | null>(null);
  const [isRefreshingProfile, setIsRefreshingProfile] = useState(false);
  const [copiedUid, setCopiedUid] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('organizations');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [withdrawalFilter, setWithdrawalFilter] = useState<'all' | WithdrawalStatus>('all');
  const [declineTarget, setDeclineTarget] = useState<Withdrawal | null>(null);
  const [declineReason, setDeclineReason] = useState('');

  // Re-fetch fresh user profile from Firestore on mount so newly promoted super admins
  // are recognized reliably without requiring a manual sign-out/sign-in.
  useEffect(() => {
    if (!user?.uid) return;
    let cancelled = false;
    (async () => {
      try {
        const fresh = await getUserDocument(user.uid);
        if (!cancelled) {
          setProfile(fresh);
          setProfileFetchError(null);
          setVerifiedUid(user.uid);
        }
      } catch (err) {
        if (!cancelled) {
          setProfileFetchError(
            err instanceof Error ? err.message : 'Unable to verify admin profile.'
          );
          setVerifiedUid(user.uid);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.uid, setProfile]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/auth/login?redirect=/admin/organizations');
    }
  }, [authLoading, user, router]);

  const isCheckingProfile = !!user && verifiedUid !== user.uid && !profile?.isAdmin;
  const isSuperAdmin = !!user && !!profile?.isAdmin;

  const {
    data: organizations,
    isLoading: orgsLoading,
    isError: orgsIsError,
    error: orgsError,
    refetch: refetchOrgs,
    isFetching: orgsFetching,
  } = useAllOrganizations(isSuperAdmin);

  const {
    data: superAdmins,
    isLoading: adminsLoading,
    isError: adminsIsError,
    error: adminsError,
    refetch: refetchAdmins,
    isFetching: adminsFetching,
  } = useSuperAdminUsers(isSuperAdmin);

  const {
    data: withdrawals,
    isLoading: withdrawalsLoading,
    isError: withdrawalsIsError,
    error: withdrawalsError,
    refetch: refetchWithdrawals,
    isFetching: withdrawalsFetching,
  } = useAllWithdrawals(isSuperAdmin);

  const updateWithdrawal = useUpdateAnyWithdrawal();

  const orgMap = useMemo(() => {
    const map = new Map<string, { name: string; slug: string }>();
    (organizations ?? []).forEach((o) => map.set(o.id, { name: o.name, slug: o.slug }));
    return map;
  }, [organizations]);

  const filteredOrganizations = useMemo(() => {
    if (!organizations) return [];
    const q = searchQuery.trim().toLowerCase();
    return organizations.filter((org) => {
      const matchesStatus = statusFilter === 'all' || org.status === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        org.name.toLowerCase().includes(q) ||
        org.slug.toLowerCase().includes(q) ||
        (org.country || '').toLowerCase().includes(q) ||
        (org.category || '').toLowerCase().includes(q)
      );
    });
  }, [organizations, searchQuery, statusFilter]);

  const filteredWithdrawals = useMemo(() => {
    if (!withdrawals) return [];
    if (withdrawalFilter === 'all') return withdrawals;
    return withdrawals.filter((w) => w.status === withdrawalFilter);
  }, [withdrawals, withdrawalFilter]);

  const stats = useMemo(() => {
    const total = organizations?.length ?? 0;
    const active = organizations?.filter((o) => o.status === 'active').length ?? 0;
    const pendingPayouts =
      withdrawals?.filter((w) => w.status === 'pending' || w.status === 'processing').length ?? 0;
    const totalAdmins = superAdmins?.length ?? 0;
    return { total, active, pendingPayouts, totalAdmins };
  }, [organizations, withdrawals, superAdmins]);

  async function handleUpdateWithdrawalStatus(
    withdrawal: Withdrawal,
    status: WithdrawalStatus,
    failureReason?: string
  ) {
    try {
      await updateWithdrawal.mutateAsync({
        orgId: withdrawal.orgId,
        withdrawalId: withdrawal.id,
        status,
        failureReason,
      });
      toast.success(
        status === 'processing'
          ? 'Withdrawal marked as processing'
          : status === 'completed'
            ? 'Withdrawal marked as completed'
            : 'Withdrawal declined'
      );
      if (status === 'failed') {
        setDeclineTarget(null);
      }
    } catch {
      toast.error('Failed to update withdrawal status');
    }
  }

  async function handleRecheckAccess() {
    if (!user?.uid) return;
    setIsRefreshingProfile(true);
    try {
      const fresh = await getUserDocument(user.uid);
      setProfile(fresh);
      setProfileFetchError(null);
      setVerifiedUid(user.uid);
      if (fresh?.isAdmin) {
        toast.success('Super admin access confirmed.');
        refetchOrgs();
        refetchAdmins();
        refetchWithdrawals();
      } else {
        toast.info('isAdmin is still not enabled on this user document.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to check access.';
      setProfileFetchError(msg);
      toast.error(msg);
    } finally {
      setIsRefreshingProfile(false);
    }
  }

  async function handleCopyUid(uid: string) {
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(uid);
      toast.success('UID copied');
      setTimeout(() => setCopiedUid((prev) => (prev === uid ? null : prev)), 2000);
    } catch {
      toast.error('Failed to copy UID');
    }
  }

  async function handleSignOut() {
    await logOut();
    router.replace('/auth/login');
  }

  if (authLoading || !user || isCheckingProfile) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background">
        <Loader2 className="size-8 animate-spin text-primary" />
        <p className="text-xs font-medium text-muted-foreground">
          Verifying super admin access...
        </p>
      </div>
    );
  }

  if (!isSuperAdmin) {
    return (
      <div className="flex min-h-screen flex-col bg-background pb-20 md:pb-0">
        <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6 md:h-16">
            <Link href="/" className="inline-flex items-center">
              <QuorumLogo size="sm" />
            </Link>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <TopUserMenu showNameOnDesktop />
            </div>
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center px-4 py-12">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <div className="mb-2 flex size-11 items-center justify-center rounded-xl border border-border/80 bg-muted/40">
                <ShieldAlert className="size-5 text-primary" />
              </div>
              <CardTitle className="font-display text-xl">Super admin access required</CardTitle>
              <CardDescription>
                Your account does not currently have platform super admin privileges.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              {profileFetchError && (
                <div className="flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <span>{profileFetchError}</span>
                </div>
              )}

              <div className="space-y-2 rounded-xl border border-border/80 bg-muted/20 p-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">Signed-in email</span>
                  <span className="font-medium text-foreground">{user.email}</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">User UID</span>
                  <button
                    type="button"
                    onClick={() => handleCopyUid(user.uid)}
                    className="inline-flex items-center gap-1.5 font-mono text-foreground hover:text-primary"
                  >
                    <span className="max-w-[180px] truncate">{user.uid}</span>
                    {copiedUid === user.uid ? (
                      <Check className="size-3.5 text-success" />
                    ) : (
                      <Copy className="size-3.5 text-muted-foreground" />
                    )}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">Firestore field</span>
                  <span className="font-mono text-foreground">users/{'{uid}'}.isAdmin</span>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground">
                To grant super admin access, open Firebase Console &rarr; Firestore Database &rarr;{' '}
                <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">users</code>{' '}
                collection &rarr; select your UID above and set{' '}
                <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">
                  isAdmin: true
                </code>{' '}
                (boolean), then click Re-check access below.
              </p>

              <div className="flex flex-col gap-2 pt-2 sm:flex-row">
                <Button
                  onClick={handleRecheckAccess}
                  disabled={isRefreshingProfile}
                  className="flex-1"
                >
                  {isRefreshingProfile ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <RefreshCw className="size-4" />
                  )}
                  Re-check access
                </Button>
                <Link href="/org" className="flex-1">
                  <Button variant="outline" className="w-full">
                    My organizations
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </main>

        {/* Bottom-stuck mobile navigation */}
        <nav
          className="fixed inset-x-0 bottom-0 z-50 border-t border-border/80 bg-background/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden"
          aria-label="Mobile navigation"
        >
          <div className="grid h-15 grid-cols-3">
            <Link
              href="/"
              className="flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium text-muted-foreground hover:text-foreground"
            >
              <Home className="size-4" />
              <span>Home</span>
            </Link>
            <Link
              href="/org"
              className="flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium text-muted-foreground hover:text-foreground"
            >
              <Building2 className="size-4" />
              <span>Orgs</span>
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium text-muted-foreground hover:text-destructive"
            >
              <LogOut className="size-4" />
              <span>Sign out</span>
            </button>
          </div>
        </nav>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-10">
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 md:h-16 lg:px-8">
          <div className="flex items-center gap-2.5">
            <Link href="/" className="shrink-0">
              <QuorumLogo size="sm" />
            </Link>
            <span className="border-l border-border/80 pl-2.5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              Super Admin
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                refetchOrgs();
                refetchAdmins();
                refetchWithdrawals();
              }}
              disabled={orgsFetching || adminsFetching || withdrawalsFetching}
              className="h-9 px-2.5 sm:px-3"
              aria-label="Refresh super admin data"
            >
              <RefreshCw
                className={cn(
                  'size-3.5',
                  (orgsFetching || adminsFetching || withdrawalsFetching) && 'animate-spin'
                )}
              />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <Link href="/org" className="hidden md:inline-flex">
              <Button variant="outline" size="sm">
                <Building2 className="size-4" />
                My orgs
              </Button>
            </Link>
            <ThemeToggle />
            <TopUserMenu showNameOnDesktop />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 md:space-y-8 md:py-8 lg:px-8">
        <PageHeader
          eyebrow="Platform Admin"
          title="Platform Governance"
          description="Super admin registry of all organizations and platform administrators on Quorum."
        />

        {/* Crisp KPI Ledger Strip */}
        <StatCardGrid className="grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <StatCardItem>
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  Organizations
                </p>
                <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
                  {orgsLoading ? '—' : stats.total}
                </p>
              </CardContent>
            </Card>
          </StatCardItem>
          <StatCardItem>
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  Active portals
                </p>
                <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-success">
                  {orgsLoading ? '—' : stats.active}
                </p>
              </CardContent>
            </Card>
          </StatCardItem>
          <StatCardItem>
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  Pending payouts
                </p>
                <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                  {withdrawalsLoading ? '—' : stats.pendingPayouts}
                </p>
              </CardContent>
            </Card>
          </StatCardItem>
          <StatCardItem>
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  Super admins
                </p>
                <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-primary">
                  {adminsLoading ? '—' : stats.totalAdmins}
                </p>
              </CardContent>
            </Card>
          </StatCardItem>
        </StatCardGrid>

        <Tabs
          value={activeTab}
          onValueChange={(val) => setActiveTab(val as AdminTab)}
          className="space-y-4"
        >
          <TabsList className="w-full sm:w-auto">
            <TabsTrigger value="organizations" className="flex-1 sm:flex-initial">
              <Building2 className="mr-1.5 size-3.5" />
              Organizations ({organizations?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="withdrawals" className="flex-1 sm:flex-initial">
              <Banknote className="mr-1.5 size-3.5" />
              Withdrawals ({stats.pendingPayouts})
            </TabsTrigger>
            <TabsTrigger value="admins" className="flex-1 sm:flex-initial">
              <Shield className="mr-1.5 size-3.5" />
              Super Admins ({superAdmins?.length ?? 0})
            </TabsTrigger>
          </TabsList>

          {/* Organizations Tab */}
          <TabsContent value="organizations" className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 sm:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by name, slug, country, or category..."
                  className="pl-9"
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {(['all', 'active', 'suspended', 'archived'] as const).map((status) => (
                  <Button
                    key={status}
                    type="button"
                    size="sm"
                    variant={statusFilter === status ? 'default' : 'outline'}
                    onClick={() => setStatusFilter(status)}
                    className="h-8 capitalize"
                  >
                    {status}
                  </Button>
                ))}
              </div>
            </div>

            {orgsIsError ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
                  <AlertCircle className="size-6 text-destructive" />
                  <div>
                    <p className="font-medium">Failed to load organizations</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {orgsError instanceof Error ? orgsError.message : 'Check Firestore permissions or connectivity.'}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => refetchOrgs()}>
                    <RefreshCw className="size-3.5" />
                    Retry
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="space-y-3 md:hidden">
                  {orgsLoading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <Card key={i}>
                        <CardContent className="space-y-3 p-4">
                          <Skeleton className="h-5 w-44" />
                          <Skeleton className="h-4 w-32" />
                          <Skeleton className="h-9 w-full" />
                        </CardContent>
                      </Card>
                    ))
                  ) : filteredOrganizations.length === 0 ? (
                    <Card>
                      <CardContent className="py-10 text-center text-sm text-muted-foreground">
                        No organizations match your filter.
                      </CardContent>
                    </Card>
                  ) : (
                    filteredOrganizations.map((org) => (
                      <Card key={org.id}>
                        <CardContent className="space-y-3 p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <Avatar size="sm" className="rounded-md">
                                {org.logoURL ? (
                                  <AvatarImage src={org.logoURL} alt={org.name} referrerPolicy="no-referrer" />
                                ) : null}
                                <AvatarFallback className="rounded-md">
                                  {org.name.charAt(0).toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <p className="truncate font-medium">{org.name}</p>
                                <p className="truncate font-mono text-xs text-muted-foreground">
                                  /{org.slug}
                                </p>
                              </div>
                            </div>
                            <Badge
                              variant={org.status === 'active' ? 'default' : 'outline'}
                              className={
                                org.status === 'active'
                                  ? 'bg-success text-success-foreground capitalize'
                                  : 'capitalize'
                              }
                            >
                              {org.status}
                            </Badge>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            {org.category && <Badge variant="secondary">{org.category}</Badge>}
                            {org.country && <span>{org.country}</span>}
                            <span className="ml-auto inline-flex items-center gap-1 font-mono tabular-nums">
                              <Users className="size-3.5" />
                              {org.adminIds?.length ?? 0} admins
                            </span>
                          </div>

                          <div className="flex gap-2 pt-1">
                            <Link href={`/org/${org.slug}`} target="_blank" className="flex-1">
                              <Button variant="outline" size="sm" className="w-full">
                                Public page
                              </Button>
                            </Link>
                            <Link href={`/org/${org.slug}/dashboard`} className="flex-1">
                              <Button size="sm" className="w-full">
                                Open
                                <ExternalLink className="size-3.5" />
                              </Button>
                            </Link>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>

                {/* Desktop Ledger Table */}
                <Card className="hidden md:block">
                  <CardHeader>
                    <CardTitle className="font-display text-lg">
                      Organizations{' '}
                      <span className="font-mono text-sm font-normal text-muted-foreground">
                        ({filteredOrganizations.length})
                      </span>
                    </CardTitle>
                    <CardDescription>
                      View and inspect all organizations registered on the platform.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="border-t border-border/80">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Organization</TableHead>
                            <TableHead>Country</TableHead>
                            <TableHead>Category</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Admins</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {orgsLoading ? (
                            Array.from({ length: 5 }).map((_, i) => (
                              <TableRow key={i}>
                                <TableCell><Skeleton className="h-5 w-48" /></TableCell>
                                <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                                <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                                <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                                <TableCell><Skeleton className="h-5 w-12" /></TableCell>
                                <TableCell><Skeleton className="ml-auto h-5 w-16" /></TableCell>
                              </TableRow>
                            ))
                          ) : filteredOrganizations.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                                No organizations found.
                              </TableCell>
                            </TableRow>
                          ) : (
                            filteredOrganizations.map((org) => (
                              <TableRow key={org.id}>
                                <TableCell>
                                  <div className="flex items-center gap-3">
                                    <Avatar size="sm" className="rounded-md">
                                      {org.logoURL ? (
                                        <AvatarImage src={org.logoURL} alt={org.name} referrerPolicy="no-referrer" />
                                      ) : null}
                                      <AvatarFallback className="rounded-md">
                                        {org.name.charAt(0).toUpperCase()}
                                      </AvatarFallback>
                                    </Avatar>
                                    <div>
                                      <p className="font-medium">{org.name}</p>
                                      <p className="font-mono text-xs text-muted-foreground">/{org.slug}</p>
                                    </div>
                                  </div>
                                </TableCell>
                                <TableCell className="text-sm">{org.country}</TableCell>
                                <TableCell>
                                  <Badge variant="secondary">{org.category}</Badge>
                                </TableCell>
                                <TableCell>
                                  <Badge
                                    variant={org.status === 'active' ? 'default' : 'outline'}
                                    className={
                                      org.status === 'active'
                                        ? 'bg-success text-success-foreground capitalize'
                                        : 'capitalize'
                                    }
                                  >
                                    {org.status}
                                  </Badge>
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-1.5 font-mono text-sm tabular-nums">
                                    <Users className="size-3.5 text-muted-foreground" />
                                    <span>{org.adminIds?.length ?? 0}</span>
                                  </div>
                                </TableCell>
                                <TableCell className="text-right">
                                  <div className="inline-flex items-center gap-1">
                                    <Link
                                      href={`/org/${org.slug}`}
                                      target="_blank"
                                      className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}
                                    >
                                      Public
                                    </Link>
                                    <Link
                                      href={`/org/${org.slug}/dashboard`}
                                      className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'gap-1.5')}
                                    >
                                      Open
                                      <ExternalLink className="size-3.5" />
                                    </Link>
                                  </div>
                                </TableCell>
                              </TableRow>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>

          {/* Withdrawals Queue Tab */}
          <TabsContent value="withdrawals" className="space-y-4">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {(['all', 'pending', 'processing', 'completed', 'failed'] as const).map((status) => (
                <Button
                  key={status}
                  type="button"
                  size="sm"
                  variant={withdrawalFilter === status ? 'default' : 'outline'}
                  onClick={() => setWithdrawalFilter(status)}
                  className="h-8 capitalize"
                >
                  {status}
                </Button>
              ))}
            </div>

            {withdrawalsIsError ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
                  <AlertCircle className="size-6 text-destructive" />
                  <div>
                    <p className="font-medium">Failed to load withdrawal queue</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {withdrawalsError instanceof Error
                        ? withdrawalsError.message
                        : 'Check Firestore permissions or connectivity.'}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => refetchWithdrawals()}>
                    <RefreshCw className="size-3.5" />
                    Retry
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <>
                {/* Mobile withdrawal cards */}
                <div className="space-y-3 md:hidden">
                  {withdrawalsLoading ? (
                    Array.from({ length: 3 }).map((_, i) => (
                      <Card key={i}>
                        <CardContent className="space-y-3 p-4">
                          <Skeleton className="h-5 w-40" />
                          <Skeleton className="h-4 w-56" />
                          <Skeleton className="h-9 w-full" />
                        </CardContent>
                      </Card>
                    ))
                  ) : filteredWithdrawals.length === 0 ? (
                    <Card>
                      <CardContent className="py-10 text-center text-sm text-muted-foreground">
                        No withdrawal requests match your filter.
                      </CardContent>
                    </Card>
                  ) : (
                    filteredWithdrawals.map((w) => {
                      const orgInfo = orgMap.get(w.orgId);
                      return (
                        <Card key={`${w.orgId}-${w.id}`}>
                          <CardContent className="space-y-3 p-4">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate font-medium">
                                  {orgInfo?.name || w.orgId}
                                </p>
                                <p className="font-mono text-base font-bold tabular-nums">
                                  {w.amount.toLocaleString()} {CURRENCY}
                                </p>
                              </div>
                              <Badge
                                variant={
                                  w.status === 'completed'
                                    ? 'default'
                                    : w.status === 'failed'
                                      ? 'destructive'
                                      : 'outline'
                                }
                                className={cn(
                                  'capitalize',
                                  w.status === 'completed' && 'bg-success text-success-foreground',
                                  w.status === 'pending' && 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                )}
                              >
                                {w.status}
                              </Badge>
                            </div>

                            <div className="space-y-1 rounded-lg border border-border/70 bg-muted/20 p-2.5 text-xs">
                              <p className="font-medium">{w.bankDetails?.bankName || '-'}</p>
                              <p className="text-muted-foreground">
                                {w.bankDetails?.accountName} · <span className="font-mono">{w.bankDetails?.accountNumber}</span>
                              </p>
                              <p className="font-mono text-muted-foreground">
                                SWIFT: {w.bankDetails?.swiftCode || '-'}
                              </p>
                              <p className="text-muted-foreground tabular-nums">
                                Requested {w.requestedAt?.toDate ? format(w.requestedAt.toDate(), 'MMM d, yyyy') : '-'}
                              </p>
                            </div>

                            {w.failureReason && (
                              <p className="text-xs text-destructive">Reason: {w.failureReason}</p>
                            )}

                            {(w.status === 'pending' || w.status === 'processing') && (
                              <div className="flex flex-wrap gap-2 pt-1">
                                {w.status === 'pending' && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="flex-1"
                                    disabled={updateWithdrawal.isPending}
                                    onClick={() => handleUpdateWithdrawalStatus(w, 'processing')}
                                  >
                                    <Clock className="size-3.5" />
                                    Processing
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  className="flex-1"
                                  disabled={updateWithdrawal.isPending}
                                  onClick={() => handleUpdateWithdrawalStatus(w, 'completed')}
                                >
                                  <CheckCircle2 className="size-3.5" />
                                  Complete
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  disabled={updateWithdrawal.isPending}
                                  onClick={() => {
                                    setDeclineReason('');
                                    setDeclineTarget(w);
                                  }}
                                >
                                  <XCircle className="size-3.5" />
                                  Decline
                                </Button>
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      );
                    })
                  )}
                </div>

                {/* Desktop withdrawal ledger table */}
                <Card className="hidden md:block">
                  <CardHeader>
                    <CardTitle className="font-display text-lg">
                      Payout Queue{' '}
                      <span className="font-mono text-sm font-normal text-muted-foreground">
                        ({filteredWithdrawals.length})
                      </span>
                    </CardTitle>
                    <CardDescription>
                      Review beneficiary bank details, mark payouts as processing, complete disbursements, or decline requests.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="border-t border-border/80">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Organization</TableHead>
                            <TableHead>Amount</TableHead>
                            <TableHead>Beneficiary Bank</TableHead>
                            <TableHead>Requested</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {withdrawalsLoading ? (
                            Array.from({ length: 4 }).map((_, i) => (
                              <TableRow key={i}>
                                <TableCell><Skeleton className="h-5 w-40" /></TableCell>
                                <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                                <TableCell><Skeleton className="h-5 w-48" /></TableCell>
                                <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                                <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                                <TableCell><Skeleton className="ml-auto h-5 w-32" /></TableCell>
                              </TableRow>
                            ))
                          ) : filteredWithdrawals.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                                No withdrawal requests found.
                              </TableCell>
                            </TableRow>
                          ) : (
                            filteredWithdrawals.map((w) => {
                              const orgInfo = orgMap.get(w.orgId);
                              return (
                                <TableRow key={`${w.orgId}-${w.id}`}>
                                  <TableCell>
                                    <div>
                                      <p className="font-medium">{orgInfo?.name || w.orgId}</p>
                                      {orgInfo?.slug && (
                                        <p className="font-mono text-xs text-muted-foreground">/{orgInfo.slug}</p>
                                      )}
                                    </div>
                                  </TableCell>
                                  <TableCell className="font-mono font-semibold tabular-nums">
                                    {w.amount.toLocaleString()} {CURRENCY}
                                  </TableCell>
                                  <TableCell>
                                    <div className="space-y-0.5 text-xs">
                                      <p className="font-medium text-foreground">
                                        {w.bankDetails?.bankName || '-'} · {w.bankDetails?.accountName}
                                      </p>
                                      <p className="font-mono text-muted-foreground">
                                        Acct: {w.bankDetails?.accountNumber} · SWIFT: {w.bankDetails?.swiftCode}
                                      </p>
                                    </div>
                                  </TableCell>
                                  <TableCell className="text-sm text-muted-foreground tabular-nums">
                                    {w.requestedAt?.toDate ? format(w.requestedAt.toDate(), 'MMM d, yyyy') : '-'}
                                  </TableCell>
                                  <TableCell>
                                    <div className="space-y-1">
                                      <Badge
                                        variant={
                                          w.status === 'completed'
                                            ? 'default'
                                            : w.status === 'failed'
                                              ? 'destructive'
                                              : 'outline'
                                        }
                                        className={cn(
                                          'capitalize',
                                          w.status === 'completed' && 'bg-success text-success-foreground',
                                          w.status === 'pending' && 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                        )}
                                      >
                                        {w.status}
                                      </Badge>
                                      {w.failureReason && (
                                        <p className="max-w-[200px] truncate text-[11px] text-destructive" title={w.failureReason}>
                                          {w.failureReason}
                                        </p>
                                      )}
                                    </div>
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {w.status === 'pending' || w.status === 'processing' ? (
                                      <div className="inline-flex items-center gap-1.5">
                                        {w.status === 'pending' && (
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={updateWithdrawal.isPending}
                                            onClick={() => handleUpdateWithdrawalStatus(w, 'processing')}
                                          >
                                            Processing
                                          </Button>
                                        )}
                                        <Button
                                          size="sm"
                                          disabled={updateWithdrawal.isPending}
                                          onClick={() => handleUpdateWithdrawalStatus(w, 'completed')}
                                        >
                                          Complete
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                          disabled={updateWithdrawal.isPending}
                                          onClick={() => {
                                            setDeclineReason('');
                                            setDeclineTarget(w);
                                          }}
                                        >
                                          Decline
                                        </Button>
                                      </div>
                                    ) : (
                                      <span className="text-xs text-muted-foreground">Settled</span>
                                    )}
                                  </TableCell>
                                </TableRow>
                              );
                            })
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>

          {/* Super Admins Directory Tab */}
          <TabsContent value="admins" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="font-display text-lg">
                  Super Administrators{' '}
                  <span className="font-mono text-sm font-normal text-muted-foreground">
                    ({superAdmins?.length ?? 0})
                  </span>
                </CardTitle>
                <CardDescription>
                  Accounts with{' '}
                  <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">
                    isAdmin: true
                  </code>{' '}
                  in the Firestore{' '}
                  <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">users</code>{' '}
                  collection have full platform super admin permissions.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {adminsIsError ? (
                  <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
                    <AlertCircle className="size-6 text-destructive" />
                    <p className="text-sm text-muted-foreground">
                      {adminsError instanceof Error ? adminsError.message : 'Failed to load super admin users.'}
                    </p>
                    <Button size="sm" variant="outline" onClick={() => refetchAdmins()}>
                      <RefreshCw className="size-3.5" />
                      Retry
                    </Button>
                  </div>
                ) : adminsLoading ? (
                  <div className="space-y-3">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <Skeleton key={i} className="h-14 w-full" />
                    ))}
                  </div>
                ) : !superAdmins || superAdmins.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    No users found with <code className="font-mono">isAdmin: true</code>.
                  </p>
                ) : (
                  <>
                    {/* Mobile cards */}
                    <div className="space-y-3 md:hidden">
                      {superAdmins.map((admin) => (
                        <div
                          key={admin.id}
                          className="space-y-2 rounded-xl border border-border/80 bg-muted/15 p-3.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <Avatar size="sm">
                                {admin.photoURL ? (
                                  <AvatarImage
                                    src={admin.photoURL}
                                    alt={admin.displayName}
                                    referrerPolicy="no-referrer"
                                  />
                                ) : null}
                                <AvatarFallback>
                                  {(admin.displayName || admin.email || '?').charAt(0).toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium">
                                  {admin.displayName || 'Unnamed user'}
                                </p>
                                <p className="truncate text-xs text-muted-foreground">
                                  {admin.email}
                                </p>
                              </div>
                            </div>
                            {admin.id === user.uid && (
                              <Badge variant="default" className="shrink-0">
                                You
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center justify-between border-t border-border/60 pt-2 text-xs">
                            <span className="text-muted-foreground">UID</span>
                            <button
                              type="button"
                              onClick={() => handleCopyUid(admin.id)}
                              className="inline-flex items-center gap-1.5 font-mono text-foreground hover:text-primary"
                            >
                              <span className="max-w-[180px] truncate">{admin.id}</span>
                              {copiedUid === admin.id ? (
                                <Check className="size-3.5 text-success" />
                              ) : (
                                <Copy className="size-3.5 text-muted-foreground" />
                              )}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop table */}
                    <div className="hidden overflow-hidden rounded-xl border border-border/80 md:block">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>User</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead>Account Type</TableHead>
                            <TableHead className="text-right">Firestore UID</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {superAdmins.map((admin) => (
                            <TableRow key={admin.id}>
                              <TableCell>
                                <div className="flex items-center gap-2.5">
                                  <Avatar size="sm">
                                    {admin.photoURL ? (
                                      <AvatarImage
                                        src={admin.photoURL}
                                        alt={admin.displayName}
                                        referrerPolicy="no-referrer"
                                      />
                                    ) : null}
                                    <AvatarFallback>
                                      {(admin.displayName || admin.email || '?').charAt(0).toUpperCase()}
                                    </AvatarFallback>
                                  </Avatar>
                                  <span className="font-medium">
                                    {admin.displayName || 'Unnamed user'}
                                  </span>
                                  {admin.id === user.uid && (
                                    <Badge variant="secondary" className="text-[11px]">
                                      You
                                    </Badge>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="text-sm">{admin.email}</TableCell>
                              <TableCell>
                                <Badge variant="outline" className="font-mono text-xs">
                                  {admin.type}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right">
                                <button
                                  type="button"
                                  onClick={() => handleCopyUid(admin.id)}
                                  className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-foreground"
                                >
                                  <span>{admin.id}</span>
                                  {copiedUid === admin.id ? (
                                    <Check className="size-3.5 text-success" />
                                  ) : (
                                    <Copy className="size-3.5" />
                                  )}
                                </button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Decline Withdrawal Dialog */}
      <Dialog
        open={!!declineTarget}
        onOpenChange={(open) => {
          if (!open) setDeclineTarget(null);
        }}
        onExitComplete={() => {
          if (!declineTarget) setDeclineReason('');
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Decline withdrawal request</DialogTitle>
            <DialogDescription>
              Provide a reason why this{' '}
              {declineTarget ? `${declineTarget.amount.toLocaleString()} ${CURRENCY}` : ''} payout request is being declined. The funds will return to the organization&apos;s available balance.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="declineReason">Failure reason</Label>
            <Textarea
              id="declineReason"
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
              placeholder="e.g. Invalid SWIFT/BIC code or mismatched beneficiary account name"
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeclineTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={updateWithdrawal.isPending}
              onClick={() => {
                if (declineTarget) {
                  handleUpdateWithdrawalStatus(declineTarget, 'failed', declineReason);
                }
              }}
            >
              {updateWithdrawal.isPending ? 'Declining...' : 'Confirm decline'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bottom-stuck mobile navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border/80 bg-background/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="Super admin mobile navigation"
      >
        <div className="grid h-15 grid-cols-5">
          <Link
            href="/"
            className="flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <Home className="size-4" />
            <span>Home</span>
          </Link>
          <button
            type="button"
            onClick={() => setActiveTab('organizations')}
            className={cn(
              'relative flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium transition-colors',
              activeTab === 'organizations'
                ? 'text-primary before:absolute before:inset-x-3 before:top-0 before:h-0.5 before:bg-primary'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Building2 className="size-4" />
            <span>Registry</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('withdrawals')}
            className={cn(
              'relative flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium transition-colors',
              activeTab === 'withdrawals'
                ? 'text-primary before:absolute before:inset-x-3 before:top-0 before:h-0.5 before:bg-primary'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Banknote className="size-4" />
            <span>Payouts</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('admins')}
            className={cn(
              'relative flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium transition-colors',
              activeTab === 'admins'
                ? 'text-primary before:absolute before:inset-x-3 before:top-0 before:h-0.5 before:bg-primary'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Shield className="size-4" />
            <span>Admins</span>
          </button>
          <Link
            href="/org"
            className="flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <Building2 className="size-4" />
            <span>My Orgs</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
