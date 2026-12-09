"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ExternalLink,
  LayoutDashboard,
  Loader2,
  Plus,
  Building2,
  Globe,
  Tag,
  Mail,
  Check,
  X,
  UserCog,
  Home,
  Shield,
  LogOut,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { QueryErrorBanner } from "@/components/shared/query-error-banner";
import { useAuthStore } from "@/store/auth-store";
import { useUserOrganizations } from "@/hooks/use-user-organizations";
import {
  usePendingInvitations,
  useAcceptInvitation,
  useRejectInvitation,
} from "@/hooks/use-invitations";
import { ADMIN_ROLES } from "@/types/admin";
import { stripHtml } from "@/lib/sanitize-html";
import { logOut } from "@/lib/firebase/auth";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { TopUserMenu } from "@/components/shared/top-user-menu";
import { QuorumLogo } from "@/components/shared/quorum-logo";
import { toast } from "sonner";

export default function MyOrganizationsPage() {
  const router = useRouter();
  const { user, profile, isLoading: authLoading } = useAuthStore();
  const {
    data: organizations,
    isLoading: orgsLoading,
    isError: orgsError,
    refetch: refetchOrgs,
  } = useUserOrganizations(user?.uid);
  const {
    data: invitations,
    isLoading: invitationsLoading,
    isError: invitationsError,
    refetch: refetchInvitations,
  } = usePendingInvitations(user?.email?.toLowerCase() ?? undefined);
  const acceptInvitation = useAcceptInvitation();
  const rejectInvitation = useRejectInvitation();
  const [actingInvitation, setActingInvitation] = useState<{
    id: string;
    action: "accept" | "reject";
  } | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/auth/login");
    }
  }, [authLoading, user, router]);

  const handleAccept = async (invitation: NonNullable<typeof invitations>[number]) => {
    if (!user || actingInvitation) return;
    setActingInvitation({ id: invitation.id, action: "accept" });
    try {
      await acceptInvitation.mutateAsync({ invitation, userUid: user.uid });
      toast.success(`You are now an admin of ${invitation.orgName}`);
    } catch {
      toast.error("Failed to accept invitation");
    } finally {
      setActingInvitation(null);
    }
  };

  const handleReject = async (invitation: NonNullable<typeof invitations>[number]) => {
    if (actingInvitation) return;
    setActingInvitation({ id: invitation.id, action: "reject" });
    try {
      await rejectInvitation.mutateAsync(invitation);
      toast.success("Invitation rejected");
    } catch {
      toast.error("Failed to reject invitation");
    } finally {
      setActingInvitation(null);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  async function handleSignOut() {
    await logOut();
    router.replace("/auth/login");
  }

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 md:h-16 lg:px-8">
          <Link href="/" className="inline-flex items-center">
            <QuorumLogo size="sm" />
          </Link>
          <div className="flex items-center gap-2">
            {profile?.isAdmin && (
              <Link href="/admin/organizations" className="hidden md:inline-flex">
                <Button variant="outline" size="sm">
                  <Shield className="size-4 text-primary" />
                  Super admin
                </Button>
              </Link>
            )}
            <Link href="/org/create" className="hidden md:inline-flex">
              <Button size="sm">
                <Plus className="size-4" />
                New organization
              </Button>
            </Link>
            <ThemeToggle />
            <TopUserMenu showNameOnDesktop />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 md:py-10 lg:px-8">
        <PageHeader
          eyebrow="Workspace"
          title="My Organizations"
          description={
            profile?.displayName
              ? `Signed in as ${profile.displayName}`
              : "Select an organization portal or launch a new one"
          }
        />

        {invitationsError && (
          <div className="mt-6">
            <QueryErrorBanner
              message="Unable to load pending invitations."
              onRetry={() => refetchInvitations()}
            />
          </div>
        )}

        {invitationsLoading ? (
          <div className="mt-8 space-y-4">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : invitations && invitations.length > 0 ? (
          <section className="mt-8">
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              <Mail className="size-4 text-primary" />
              Pending Invitations
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {invitations.map((inv) => {
                const roleMeta = ADMIN_ROLES.find((r) => r.value === inv.role);
                const isCardBusy = actingInvitation?.id === inv.id;
                const isAccepting = isCardBusy && actingInvitation?.action === "accept";
                const isRejecting = isCardBusy && actingInvitation?.action === "reject";
                return (
                  <Card key={inv.id}>
                    <CardHeader className="pb-3">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <Building2 className="size-4 text-primary" />
                        {inv.orgName}
                      </CardTitle>
                      <CardDescription className="flex items-center gap-1.5">
                        <UserCog className="size-3.5" />
                        {roleMeta?.label ?? inv.role}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="pb-3">
                      <p className="text-sm text-muted-foreground">
                        You&apos;ve been invited to join as an administrator.
                      </p>
                    </CardContent>
                    <CardFooter className="flex gap-2">
                      <Button
                        size="sm"
                        className="flex-1"
                        onClick={() => handleAccept(inv)}
                        disabled={!!actingInvitation}
                      >
                        {isAccepting ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Check className="size-3.5" />
                        )}
                        Accept
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => handleReject(inv)}
                        disabled={!!actingInvitation}
                      >
                        {isRejecting ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <X className="size-3.5" />
                        )}
                        Reject
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          </section>
        ) : null}

        {orgsError && (
          <div className="mt-6">
            <QueryErrorBanner
              message="Unable to load your organizations."
              onRetry={() => refetchOrgs()}
            />
          </div>
        )}

        <div
          className="mt-8 grid gap-5"
          style={{
            gridTemplateColumns:
              "repeat(auto-fill, minmax(min(100%, 300px), 1fr))",
          }}
        >
          {orgsLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <Card key={i}>
                <CardHeader className="flex-row items-center gap-4 space-y-0">
                  <Skeleton className="size-12 rounded-xl" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-5 w-32" />
                    <Skeleton className="h-4 w-20" />
                  </div>
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="mt-2 h-4 w-3/4" />
                </CardContent>
                <CardFooter>
                  <Skeleton className="h-10 w-full" />
                </CardFooter>
              </Card>
            ))
          ) : organizations && organizations.length > 0 ? (
            organizations.map((org) => (
              <Card key={org.id} className="flex flex-col transition-colors hover:border-foreground/20">
                <CardHeader className="flex-row items-center gap-3.5 space-y-0">
                  <Avatar size="lg" className="rounded-xl">
                    {org.logoURL ? (
                      <AvatarImage src={org.logoURL} alt={org.name} referrerPolicy="no-referrer" />
                    ) : null}
                    <AvatarFallback className="rounded-xl text-base font-semibold">
                      {org.name.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <CardTitle className="truncate text-base">{org.name}</CardTitle>
                    <CardDescription className="mt-0.5 flex items-center gap-1.5 text-xs capitalize">
                      <span className={org.userRole === 'admin' ? 'font-medium text-primary' : 'text-foreground'}>
                        {org.userRole === 'admin' ? 'Admin' : 'Member'}
                      </span>
                      <span aria-hidden="true">&middot;</span>
                      <span>{org.status}</span>
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 space-y-3 pt-0">
                  <p className="line-clamp-2 text-sm text-muted-foreground">
                    {stripHtml(org.description)}
                  </p>
                  <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
                    {org.country && (
                      <span className="inline-flex items-center gap-1">
                        <Globe className="size-3" />
                        {org.country}
                      </span>
                    )}
                    {org.category && (
                      <span className="inline-flex items-center gap-1">
                        <Tag className="size-3" />
                        {org.category}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 font-mono">
                      /{org.slug}
                    </span>
                  </div>
                </CardContent>
                <CardFooter className="flex gap-2">
                  <Link
                    href={`/org/${org.slug}`}
                    target="_blank"
                    className={org.userRole === 'admin' ? 'flex-1' : 'w-full'}
                  >
                    <Button variant="outline" size="sm" className="w-full">
                      <ExternalLink className="size-3.5" />
                      View page
                    </Button>
                  </Link>
                  {org.userRole === 'admin' && (
                    <Link href={`/org/${org.slug}/dashboard`} className="flex-1">
                      <Button size="sm" className="w-full">
                        <LayoutDashboard className="size-3.5" />
                        Dashboard
                      </Button>
                    </Link>
                  )}
                </CardFooter>
              </Card>
            ))
          ) : (
            <div className="col-span-full">
              <EmptyState
                icon={Building2}
                title="No organizations yet"
                description="Create your first organization to start managing memberships and donations."
                action={
                  <Link href="/org/create">
                    <Button>
                      <Plus className="size-4" />
                      Create organization
                    </Button>
                  </Link>
                }
              />
            </div>
          )}
        </div>
      </main>

      {/* Bottom-stuck mobile navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border/80 bg-background/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="Workspace mobile navigation"
      >
        <div
          className={cn(
            "grid h-15",
            profile?.isAdmin ? "grid-cols-5" : "grid-cols-4"
          )}
        >
          <Link
            href="/"
            className="flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <Home className="size-4" />
            <span>Home</span>
          </Link>
          <Link
            href="/org"
            className="relative flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium text-primary before:absolute before:inset-x-4 before:top-0 before:h-0.5 before:bg-primary"
          >
            <Building2 className="size-4" />
            <span>Orgs</span>
          </Link>
          <Link
            href="/org/create"
            className="flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <Plus className="size-4" />
            <span>New</span>
          </Link>
          {profile?.isAdmin && (
            <Link
              href="/admin/organizations"
              className="flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <Shield className="size-4" />
              <span>Admin</span>
            </Link>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium text-muted-foreground transition-colors hover:text-destructive"
          >
            <LogOut className="size-4" />
            <span>Sign out</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
