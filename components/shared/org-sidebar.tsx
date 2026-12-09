"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Heart,
  Megaphone,
  Wallet,
  MessageSquare,
  Settings,
  Shield,
  ExternalLink,
  X,
  ChevronLeft,
  Menu,
  LogOut,
  User,
  Crown,
  UserCog,
  MoreHorizontal,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useUIStore } from "@/store/ui-store";
import { useAuthStore } from "@/store/auth-store";
import { useOrganizationBySlug } from "@/hooks/use-organization";
import { useCurrentAdminRole } from "@/hooks/use-admins";
import { AdminSectionKey, canAccessAdminSection } from "@/types/admin";
import { logOut } from "@/lib/firebase/auth";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { TopUserMenu } from "@/components/shared/top-user-menu";

interface OrgSidebarProps {
  orgSlug: string;
  orgName: string;
  orgLogoURL?: string | null;
}

interface NavItem {
  key: AdminSectionKey;
  label: string;
  href: string;
  icon: LucideIcon;
}

const buildNavSections = (slug: string): { label: string; items: NavItem[] }[] => [
  {
    label: "Overview",
    items: [
      { key: "dashboard", label: "Dashboard", href: `/org/${slug}/dashboard`, icon: LayoutDashboard },
    ],
  },
  {
    label: "Community",
    items: [
      { key: "members", label: "Members", href: `/org/${slug}/members`, icon: Users },
      { key: "rooms", label: "Chat Rooms", href: `/org/${slug}/rooms`, icon: MessageSquare },
    ],
  },
  {
    label: "Fundraising & Ledger",
    items: [
      { key: "donations", label: "Donations", href: `/org/${slug}/donations`, icon: Heart },
      { key: "campaigns", label: "Campaigns", href: `/org/${slug}/campaigns`, icon: Megaphone },
      { key: "finance", label: "Finance", href: `/org/${slug}/finance`, icon: Wallet },
    ],
  },
  {
    label: "Organization",
    items: [
      { key: "admins", label: "Admins", href: `/org/${slug}/admins`, icon: UserCog },
      { key: "subscription", label: "Subscription", href: `/org/${slug}/subscription`, icon: Crown },
      { key: "settings", label: "Settings", href: `/org/${slug}/settings`, icon: Settings },
    ],
  },
];

const MOBILE_GRID_COLS: Record<number, string> = {
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
  5: "grid-cols-5",
};

export function OrgSidebar({ orgSlug, orgName, orgLogoURL }: OrgSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { sidebarOpen, setSidebarOpen } = useUIStore();
  const { user, profile } = useAuthStore();
  const { data: org } = useOrganizationBySlug(orgSlug);
  const { role } = useCurrentAdminRole(org);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const visibleSections = useMemo(() => {
    return buildNavSections(orgSlug)
      .map((section) => ({
        ...section,
        items: section.items.filter((item) => canAccessAdminSection(role, item.key)),
      }))
      .filter((section) => section.items.length > 0);
  }, [orgSlug, role]);

  const mobilePrimaryTabs = useMemo(() => {
    const preferredOrder: NavItem[] = [
      { key: "dashboard", label: "Dashboard", href: `/org/${orgSlug}/dashboard`, icon: LayoutDashboard },
      { key: "members", label: "Members", href: `/org/${orgSlug}/members`, icon: Users },
      { key: "donations", label: "Donations", href: `/org/${orgSlug}/donations`, icon: Heart },
      { key: "finance", label: "Finance", href: `/org/${orgSlug}/finance`, icon: Wallet },
      { key: "campaigns", label: "Campaigns", href: `/org/${orgSlug}/campaigns`, icon: Megaphone },
      { key: "rooms", label: "Rooms", href: `/org/${orgSlug}/rooms`, icon: MessageSquare },
      { key: "my-membership", label: "Membership", href: `/org/${orgSlug}/my-membership`, icon: User },
    ];
    return preferredOrder.filter((item) => canAccessAdminSection(role, item.key)).slice(0, 4);
  }, [orgSlug, role]);

  async function handleLogout() {
    await logOut();
    router.push("/auth/login");
  }

  const isRouteActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  const primaryHrefSet = new Set(mobilePrimaryTabs.map((t) => t.href));
  const allVisibleItems = visibleSections.flatMap((s) => s.items);
  const isMoreActive =
    allVisibleItems.some((item) => !primaryHrefSet.has(item.href) && isRouteActive(item.href)) ||
    (!primaryHrefSet.has(`/org/${orgSlug}/my-membership`) && isRouteActive(`/org/${orgSlug}/my-membership`));

  const mobileGridClass = MOBILE_GRID_COLS[mobilePrimaryTabs.length + 1] ?? "grid-cols-5";

  const userPhoto = user?.photoURL || profile?.photoURL || "";
  const userInitial =
    profile?.displayName?.charAt(0)?.toUpperCase() ||
    user?.displayName?.charAt(0)?.toUpperCase() ||
    user?.email?.charAt(0)?.toUpperCase() ||
    "?";

  const isAdminUser = !!role;
  const homeHref = isAdminUser ? `/org/${orgSlug}/dashboard` : `/org/${orgSlug}/rooms`;

  return (
    <>
      {/* Mobile / tablet top bar (< lg): Hamburger for sidebar + org branding + logged-in user avatar */}
      <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between gap-3 border-b border-border/80 bg-background/95 px-3.5 backdrop-blur-md lg:hidden">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => setMobileDrawerOpen(true)}
            aria-label="Open sidebar menu"
            className="shrink-0"
          >
            <Menu className="size-4.5" />
          </Button>
          <Link
            href={homeHref}
            className="flex min-w-0 items-center gap-2.5"
          >
            <div className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border/70 bg-primary/10">
              {orgLogoURL ? (
                <img
                  src={orgLogoURL}
                  alt={orgName}
                  referrerPolicy="no-referrer"
                  className="size-full object-cover"
                />
              ) : (
                <span className="font-display text-xs font-bold text-primary">
                  {orgName.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <span className="truncate font-display text-sm font-semibold tracking-tight">
              {orgName}
            </span>
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <ThemeToggle />
          <TopUserMenu orgSlug={orgSlug} isOrgAdmin={isAdminUser} />
        </div>
      </header>

      {/* Mobile / tablet left sidebar drawer opened from top hamburger */}
      <Sheet open={mobileDrawerOpen} onOpenChange={setMobileDrawerOpen}>
        <SheetContent side="left" className="flex w-72 flex-col p-0 lg:hidden">
          <SheetHeader className="border-b border-border/80 px-4 py-3 text-left">
            <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
              Workspace
            </span>
            <SheetTitle className="font-display text-base leading-tight">
              {orgName}
            </SheetTitle>
          </SheetHeader>

          <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
            {visibleSections.map((section) => (
              <div key={section.label} className="space-y-1">
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/80">
                  {section.label}
                </p>
                {section.items.map((item) => {
                  const isActive = isRouteActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileDrawerOpen(false)}
                      className={cn(
                        "relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                        isActive
                          ? "bg-primary/8 font-medium text-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-primary"
                          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                      )}
                    >
                      <item.icon
                        className={cn(
                          "size-4 shrink-0",
                          isActive ? "text-primary" : "text-muted-foreground"
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="space-y-2 border-t border-border/80 p-3">
            <div className="space-y-0.5">
              <Link
                href={`/org/${orgSlug}/my-membership`}
                onClick={() => setMobileDrawerOpen(false)}
              >
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-full justify-start text-xs text-muted-foreground"
                >
                  <User className="mr-2 size-3.5" />
                  My membership
                </Button>
              </Link>
              <Link
                href={`/org/${orgSlug}`}
                target="_blank"
                onClick={() => setMobileDrawerOpen(false)}
              >
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-full justify-start text-xs text-muted-foreground"
                >
                  <ExternalLink className="mr-2 size-3.5" />
                  View public page
                </Button>
              </Link>
              {profile?.isAdmin && (
                <Link
                  href="/admin/organizations"
                  onClick={() => setMobileDrawerOpen(false)}
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-full justify-start text-xs text-primary"
                  >
                    <Shield className="mr-2 size-3.5" />
                    Admin panel
                  </Button>
                </Link>
              )}
              <Link
                href="/org"
                onClick={() => setMobileDrawerOpen(false)}
              >
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-full justify-start text-xs text-muted-foreground"
                >
                  <ChevronLeft className="mr-2 size-3.5" />
                  All organizations
                </Button>
              </Link>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-full justify-start text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  handleLogout();
                }}
              >
                <LogOut className="mr-2 size-3.5" />
                Sign out
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Desktop floating reopen button when sidebar is collapsed (lg+) */}
      <button
        className={cn(
          "fixed left-3 top-3 z-50 hidden size-9 items-center justify-center rounded-md border border-border/80 bg-background shadow-xs transition-opacity duration-200 hover:bg-muted lg:flex",
          sidebarOpen && "lg:hidden"
        )}
        onClick={() => setSidebarOpen(true)}
        aria-label="Open sidebar"
      >
        <Menu className="size-4" />
      </button>

      {/* Desktop left sidebar (lg+) */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-border/80 bg-card transition-transform duration-200 lg:flex",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex min-h-16 items-center gap-2.5 border-b border-border/80 px-4 py-3">
          <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border/70 bg-primary/10">
            {orgLogoURL ? (
              <img
                src={orgLogoURL}
                alt={orgName}
                referrerPolicy="no-referrer"
                className="size-full object-cover"
              />
            ) : (
              <span className="font-display text-xs font-bold text-primary">
                {orgName.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <Link href={homeHref} className="min-w-0 flex-1">
            <span className="block text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
              Workspace
            </span>
            <span className="mt-0.5 block font-display text-sm font-semibold leading-tight tracking-tight break-words [word-break:break-word]">
              {orgName}
            </span>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Close sidebar"
          >
            <X className="size-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {visibleSections.map((section) => (
            <div key={section.label} className="space-y-1">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/80">
                {section.label}
              </p>
              {section.items.map((item) => {
                const isActive = isRouteActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                      isActive
                        ? "bg-primary/8 font-medium text-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-primary"
                        : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                    )}
                  >
                    <item.icon
                      className={cn(
                        "size-4 shrink-0",
                        isActive ? "text-primary" : "text-muted-foreground"
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="space-y-2 border-t border-border/80 p-3">
          {user && (
            <div className="flex items-center gap-2.5 rounded-md bg-muted/40 px-2.5 py-2">
              <Avatar size="sm">
                {userPhoto ? (
                  <AvatarImage
                    src={userPhoto}
                    alt={profile?.displayName || user.email || ""}
                    referrerPolicy="no-referrer"
                  />
                ) : null}
                <AvatarFallback>{userInitial}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium">
                  {profile?.displayName || user.displayName || "User"}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {user.email}
                </p>
              </div>
            </div>
          )}

          <div className="space-y-0.5">
            <Link href={`/org/${orgSlug}/my-membership`}>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-full justify-start text-xs text-muted-foreground"
              >
                <User className="mr-2 size-3.5" />
                My membership
              </Button>
            </Link>
            <Link href={`/org/${orgSlug}`} target="_blank">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-full justify-start text-xs text-muted-foreground"
              >
                <ExternalLink className="mr-2 size-3.5" />
                View public page
              </Button>
            </Link>
            {profile?.isAdmin && (
              <Link href="/admin/organizations">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-full justify-start text-xs text-primary"
                >
                  <Shield className="mr-2 size-3.5" />
                  Admin panel
                </Button>
              </Link>
            )}
            <Link href="/org">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-full justify-start text-xs text-muted-foreground"
              >
                <ChevronLeft className="mr-2 size-3.5" />
                All organizations
              </Button>
            </Link>
            <div className="flex items-center gap-1 pt-1">
              <ThemeToggle showLabel className="h-8 flex-1 justify-start text-xs" />
              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2.5 text-xs text-muted-foreground hover:text-destructive"
                onClick={handleLogout}
                title="Sign out"
              >
                <LogOut className="size-3.5" />
                <span className="sr-only">Sign out</span>
              </Button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile bottom-stuck workspace navigation bar (< lg) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border/80 bg-card/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] lg:hidden"
        aria-label="Workspace mobile navigation"
      >
        <div className={cn("grid h-15", mobileGridClass)}>
          {mobilePrimaryTabs.map((item) => {
            const active = isRouteActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium transition-colors",
                  active
                    ? "text-primary before:absolute before:inset-x-3 before:top-0 before:h-0.5 before:bg-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <item.icon className="size-4" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMoreOpen(true)}
            className={cn(
              "relative flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium transition-colors",
              isMoreActive || mobileMoreOpen
                ? "text-primary before:absolute before:inset-x-3 before:top-0 before:h-0.5 before:bg-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <MoreHorizontal className="size-4" />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Mobile bottom sheet for quick workspace actions */}
      <Sheet open={mobileMoreOpen} onOpenChange={setMobileMoreOpen}>
        <SheetContent side="bottom" className="max-h-[82vh] overflow-y-auto rounded-t-2xl px-4 pb-8 pt-5 lg:hidden">
          <SheetHeader className="px-1 pb-3 text-left">
            <SheetTitle className="font-display text-lg">{orgName}</SheetTitle>
          </SheetHeader>

          <div className="space-y-5">
            {visibleSections.map((section) => (
              <div key={section.label} className="space-y-1">
                <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {section.label}
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {section.items.map((item) => {
                    const active = isRouteActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileMoreOpen(false)}
                        className={cn(
                          "flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors",
                          active
                            ? "border-primary/40 bg-primary/8 text-foreground"
                            : "border-border/70 bg-card text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <item.icon className={cn("size-4 shrink-0", active && "text-primary")} />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="space-y-1 border-t border-border/80 pt-4">
              <Link
                href={`/org/${orgSlug}/my-membership`}
                onClick={() => setMobileMoreOpen(false)}
                className="flex items-center gap-3 rounded-lg px-2.5 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <User className="size-4" />
                My membership
              </Link>
              <Link
                href={`/org/${orgSlug}`}
                target="_blank"
                onClick={() => setMobileMoreOpen(false)}
                className="flex items-center gap-3 rounded-lg px-2.5 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <ExternalLink className="size-4" />
                View public page
              </Link>
              {profile?.isAdmin && (
                <Link
                  href="/admin/organizations"
                  onClick={() => setMobileMoreOpen(false)}
                  className="flex items-center gap-3 rounded-lg px-2.5 py-2.5 text-sm font-medium text-primary hover:bg-primary/10"
                >
                  <Shield className="size-4" />
                  Super admin panel
                </Link>
              )}
              <Link
                href="/org"
                onClick={() => setMobileMoreOpen(false)}
                className="flex items-center gap-3 rounded-lg px-2.5 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <ChevronLeft className="size-4" />
                All organizations
              </Link>
              <div className="flex items-center justify-between pt-2">
                <ThemeToggle showLabel className="h-9 px-2.5 text-sm" />
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    handleLogout();
                  }}
                  className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10"
                >
                  <LogOut className="size-4" />
                  Sign out
                </button>
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
