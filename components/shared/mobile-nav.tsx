'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Menu, X, Building2, Home, LogOut, Layers, Tag, HelpCircle, LogIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { useAuthStore } from '@/store/auth-store';
import { logOut } from '@/lib/firebase/auth';
import { toast } from 'sonner';

interface MobileNavLink {
  href: string;
  label: string;
}

interface MobileNavProps {
  navLinks?: MobileNavLink[];
}

export function MobileNav({ navLinks = [] }: MobileNavProps) {
  const router = useRouter();
  const { user, profile } = useAuthStore();
  const [open, setOpen] = useState(false);

  async function handleLogout() {
    const { error } = await logOut();
    if (error) {
      toast.error(error);
      return;
    }
    router.push('/');
  }

  return (
    <>
      <div className="flex items-center gap-1 md:hidden">
        <ThemeToggle />
        <button
          className="flex size-10 items-center justify-center rounded-lg border border-transparent hover:bg-muted"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-controls="mobile-nav-menu"
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open && (
        <div
          id="mobile-nav-menu"
          className="fixed inset-x-0 top-16 z-40 border-b border-border bg-background px-4 pb-5 pt-3 shadow-sm md:hidden"
        >
          <nav className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                onClick={() => setOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            <div className="my-1.5 border-t border-border/70 pt-2">
              <ThemeToggle showLabel className="w-full justify-start" />
            </div>
            {user ? (
              <>
                <div className="flex items-center gap-3 rounded-lg border border-border/70 bg-muted/30 px-3 py-2.5">
                  <Avatar size="sm">
                    {user.photoURL || profile?.photoURL ? (
                      <AvatarImage
                        src={user.photoURL || profile?.photoURL || ''}
                        alt={profile?.displayName || user.displayName || ''}
                        referrerPolicy="no-referrer"
                      />
                    ) : null}
                    <AvatarFallback>
                      {(profile?.displayName || user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="truncate text-sm font-medium">
                    {profile?.displayName || user.displayName || user.email}
                  </span>
                </div>
                <Link
                  href="/org"
                  className="mt-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
                  onClick={() => setOpen(false)}
                >
                  <Building2 className="size-4 text-primary" />
                  Organizations
                </Link>
                <button
                  onClick={() => {
                    setOpen(false);
                    handleLogout();
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-destructive hover:bg-destructive/10"
                >
                  <LogOut className="size-4" />
                  Log out
                </button>
              </>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Link href="/auth/login" onClick={() => setOpen(false)}>
                  <Button variant="outline" className="w-full">
                    Log in
                  </Button>
                </Link>
                <Link href="/auth/signup" onClick={() => setOpen(false)}>
                  <Button className="w-full">Start free</Button>
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}

      {/* Compact mobile sticky bottom nav (<10% height) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border/80 bg-background/95 backdrop-blur-md md:hidden"
        aria-label="Mobile navigation"
      >
        <div className="flex h-14 items-center justify-around">
          <Link
            href="/"
            className="flex flex-col items-center gap-0.5 px-2.5 py-1 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <Home className="size-4" />
            Home
          </Link>
          <Link
            href="/#features"
            className="flex flex-col items-center gap-0.5 px-2.5 py-1 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <Layers className="size-4" />
            Features
          </Link>
          <Link
            href="/pricing"
            className="flex flex-col items-center gap-0.5 px-2.5 py-1 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <Tag className="size-4" />
            Pricing
          </Link>
          <Link
            href="/#faq"
            className="flex flex-col items-center gap-0.5 px-2.5 py-1 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <HelpCircle className="size-4" />
            FAQ
          </Link>
          {user ? (
            <button
              onClick={() => router.push('/org')}
              className="flex flex-col items-center gap-0.5 px-2.5 py-1 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <Building2 className="size-4" />
              Orgs
            </button>
          ) : (
            <Link
              href="/auth/login"
              className="flex flex-col items-center gap-0.5 px-2.5 py-1 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <LogIn className="size-4" />
              Log in
            </Link>
          )}
        </div>
      </nav>
    </>
  );
}
