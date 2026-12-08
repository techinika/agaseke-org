"use client";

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
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useUIStore } from "@/store/ui-store";
import { useAuthStore } from "@/store/auth-store";
import { logOut } from "@/lib/firebase/auth";
import { ThemeToggle } from "@/components/shared/theme-toggle";

interface OrgSidebarProps {
  orgSlug: string;
  orgName: string;
}

const navSections = (slug: string) => [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", href: `/org/${slug}/dashboard`, icon: LayoutDashboard },
    ],
  },
  {
    label: "Community",
    items: [
      { label: "Members", href: `/org/${slug}/members`, icon: Users },
      { label: "Chat Rooms", href: `/org/${slug}/rooms`, icon: MessageSquare },
    ],
  },
  {
    label: "Fundraising & Ledger",
    items: [
      { label: "Donations", href: `/org/${slug}/donations`, icon: Heart },
      { label: "Campaigns", href: `/org/${slug}/campaigns`, icon: Megaphone },
      { label: "Finance", href: `/org/${slug}/finance`, icon: Wallet },
    ],
  },
  {
    label: "Organization",
    items: [
      { label: "Admins", href: `/org/${slug}/admins`, icon: UserCog },
      { label: "Subscription", href: `/org/${slug}/subscription`, icon: Crown },
      { label: "Settings", href: `/org/${slug}/settings`, icon: Settings },
    ],
  },
];

export function OrgSidebar({ orgSlug, orgName }: OrgSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { sidebarOpen, setSidebarOpen } = useUIStore();
  const { user, profile } = useAuthStore();

  async function handleLogout() {
    await logOut();
    router.push("/auth/login");
  }

  return (
    <>
      <button
        className={cn(
          "fixed left-3 top-3 z-50 flex size-9 items-center justify-center rounded-md border border-border/80 bg-background shadow-xs transition-opacity duration-200 hover:bg-muted",
          sidebarOpen && "hidden"
        )}
        onClick={() => setSidebarOpen(true)}
        aria-label="Open sidebar"
      >
        <Menu className="size-4" />
      </button>

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-border/80 bg-card transition-transform duration-200",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex min-h-16 items-center gap-2 border-b border-border/80 px-4 py-3">
          <Link href={`/org/${orgSlug}/dashboard`} className="min-w-0 flex-1">
            <span className="block text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
              Workspace
            </span>
            <span className="mt-0.5 block font-display text-base font-semibold leading-tight tracking-tight break-words [word-break:break-word]">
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
          {navSections(orgSlug).map((section) => (
            <div key={section.label} className="space-y-1">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/80">
                {section.label}
              </p>
              {section.items.map((item) => {
                const isActive =
                  pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => {
                      if (window.innerWidth < 1024) setSidebarOpen(false);
                    }}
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

        <div className="border-t border-border/80 p-3 space-y-2">
          {user && (
            <div className="flex items-center gap-2.5 rounded-md bg-muted/40 px-2.5 py-2">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-semibold text-primary">
                {profile?.displayName?.charAt(0)?.toUpperCase() ||
                  user.email?.charAt(0)?.toUpperCase() ||
                  "?"}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium">
                  {profile?.displayName || "User"}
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

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </>
  );
}
