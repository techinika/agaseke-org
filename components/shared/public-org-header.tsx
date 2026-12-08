"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  Home,
  Users,
  Heart,
  MessageSquare,
  LogIn,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Organization } from "@/types/organization";
import { useAuthStore } from "@/store/auth-store";
import { useUserMembership } from "@/hooks/use-memberships";
import { SignInModal } from "@/components/shared/sign-in-modal";
import { ThemeToggle } from "@/components/shared/theme-toggle";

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
  const [menuOpen, setMenuOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);

  const isActive = (path: string) => pathname === path;

  const links = [
    { href: `/org/${slug}`, label: "Overview", icon: Home },
    { href: `/org/${slug}/join`, label: "Membership", icon: Users },
    { href: `/org/${slug}/donate`, label: "Donate", icon: Heart },
  ];

  if (isMember) {
    links.push({
      href: `/org/${slug}/chat`,
      label: "Rooms",
      icon: MessageSquare,
    });
  }

  const accountHref = isOrgAdmin
    ? `/org/${slug}/dashboard`
    : `/org/${slug}/my-membership`;

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/80 bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href={`/org/${slug}`} className="flex min-w-0 items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/70 bg-primary/10">
            {org.logoURL ? (
              <img
                src={org.logoURL}
                alt={org.name}
                referrerPolicy="no-referrer"
                className="size-9 object-cover"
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
              className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                isActive(link.href)
                  ? "bg-muted text-foreground"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              }`}
            >
              <link.icon className={`size-4 ${isActive(link.href) ? "text-primary" : ""}`} />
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

        <div className="flex items-center gap-1 sm:hidden">
          <ThemeToggle />
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="inline-flex size-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      <SignInModal
        open={signInOpen}
        onOpenChange={setSignInOpen}
        redirectPath={pathname}
      />

      {menuOpen && (
        <div className="border-t border-border/80 bg-background sm:hidden">
          <nav className="mx-auto max-w-6xl space-y-1 px-4 py-3">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive(link.href)
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                }`}
              >
                <link.icon className={`size-4 ${isActive(link.href) ? "text-primary" : ""}`} />
                {link.label}
              </Link>
            ))}
            {user ? (
              <Link
                href={accountHref}
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
              >
                <Users className="size-4 text-primary" />
                {isOrgAdmin ? "Dashboard" : "My membership"}
              </Link>
            ) : (
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setSignInOpen(true);
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
              >
                <LogIn className="size-4 text-primary" />
                Sign in
              </button>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
