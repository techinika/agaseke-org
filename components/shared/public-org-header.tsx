"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Users,
  Heart,
  MessageSquare,
  LogIn,
  LayoutDashboard,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Organization } from "@/types/organization";
import { useAuthStore } from "@/store/auth-store";
import { useUserMembership } from "@/hooks/use-memberships";
import { SignInModal } from "@/components/shared/sign-in-modal";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { cn } from "@/lib/utils";

interface PublicOrgHeaderProps {
  org: Organization;
  slug: string;
}

export default function PublicOrgHeader({ org, slug }: PublicOrgHeaderProps) {
  const pathname = usePathname();
  const { user, profile } = useAuthStore();
  const { data: membership } = useUserMembership(org.id, user?.uid ?? "");
  const isMember = !!membership && membership.status === "active";
  const isOrgAdmin = !!user && (org.adminIds?.includes(user.uid) || !!profile?.isAdmin);
  const [signInOpen, setSignInOpen] = useState(false);

  const isActive = (path: string) => {
    if (path === `/org/${slug}`) return pathname === path;
    return pathname === path || pathname.startsWith(path + "/");
  };

  const links = [
    { href: `/org/${slug}`, label: "Overview", mobileLabel: "Home", icon: Home },
    { href: `/org/${slug}/join`, label: "Membership", mobileLabel: "Join", icon: Users },
    { href: `/org/${slug}/donate`, label: "Donate", mobileLabel: "Donate", icon: Heart },
  ];

  if (isMember) {
    links.push({
      href: `/org/${slug}/chat`,
      label: "Rooms",
      mobileLabel: "Rooms",
      icon: MessageSquare,
    });
  }

  const accountHref = isOrgAdmin
    ? `/org/${slug}/dashboard`
    : `/org/${slug}/my-membership`;

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-6 lg:px-8">
          <Link href={`/org/${slug}`} className="flex min-w-0 items-center gap-3">
            <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/70 bg-primary/10 sm:size-9">
              {org.logoURL ? (
                <img
                  src={org.logoURL}
                  alt={org.name}
                  referrerPolicy="no-referrer"
                  className="size-full object-cover"
                />
              ) : (
                <span className="font-display text-sm font-bold text-primary">
                  {org.name.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <span className="truncate font-semibold tracking-tight text-foreground">
              {org.name}
            </span>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
                  isActive(link.href)
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                <link.icon className={cn("size-4", isActive(link.href) && "text-primary")} />
                {link.label}
              </Link>
            ))}
            <ThemeToggle className="ml-1" />
            {!user && (
              <Button
                variant="outline"
                size="sm"
                className="ml-2 whitespace-nowrap"
                onClick={() => setSignInOpen(true)}
              >
                <LogIn className="size-3.5" />
                Sign in
              </Button>
            )}
            {user && (
              <Link
                href={accountHref}
                aria-label={isOrgAdmin ? "Go to dashboard" : "My membership"}
                title={isOrgAdmin ? "Dashboard" : "My membership"}
                className="ml-1.5 flex items-center gap-2 rounded-lg border border-border/70 bg-card px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
              >
                <span className="flex size-6 items-center justify-center rounded-md bg-primary/10 font-semibold text-primary">
                  {(profile?.displayName || user.displayName || user.email || "U")
                    .charAt(0)
                    .toUpperCase()}
                </span>
                <span className="hidden md:inline">
                  {isOrgAdmin ? "Admin" : "Member"}
                </span>
              </Link>
            )}
          </nav>

          {/* Compact mobile top-right utility (main nav is bottom-stuck) */}
          <div className="flex items-center gap-1.5 sm:hidden">
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Mobile bottom-stuck navigation bar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border/80 bg-background/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] sm:hidden"
        aria-label="Organization navigation"
      >
        <div
          className={cn(
            "grid h-15",
            isMember ? "grid-cols-5" : "grid-cols-4"
          )}
        >
          {links.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium transition-colors",
                  active
                    ? "text-primary before:absolute before:inset-x-3 before:top-0 before:h-0.5 before:bg-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <link.icon className="size-4" />
                <span>{link.mobileLabel}</span>
              </Link>
            );
          })}
          {user ? (
            <Link
              href={accountHref}
              className={cn(
                "relative flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium transition-colors",
                pathname.startsWith(accountHref)
                  ? "text-primary before:absolute before:inset-x-3 before:top-0 before:h-0.5 before:bg-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {isOrgAdmin ? (
                <LayoutDashboard className="size-4" />
              ) : (
                <User className="size-4" />
              )}
              <span>{isOrgAdmin ? "Dashboard" : "Member"}</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setSignInOpen(true)}
              className="relative flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <LogIn className="size-4" />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </nav>

      <SignInModal
        open={signInOpen}
        onOpenChange={setSignInOpen}
        redirectPath={pathname}
      />
    </>
  );
}
