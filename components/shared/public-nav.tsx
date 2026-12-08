'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { MobileNav } from '@/components/shared/mobile-nav';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { TopUserMenu } from '@/components/shared/top-user-menu';
import { useAuthStore } from '@/store/auth-store';

const navLinks = [
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/#features', label: 'Capabilities' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/#faq', label: 'FAQ' },
];

export function PublicNav() {
  const { user } = useAuthStore();

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b border-border/80 bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 md:h-16 lg:px-8">
          <Link href="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap">
            <span className="font-display text-xl font-bold tracking-tight text-foreground">
              Quorum<span className="text-primary">.</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-7 md:flex">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="shrink-0 whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            {user ? (
              <TopUserMenu showNameOnDesktop />
            ) : (
              <>
                <Link href="/auth/login" className="hidden md:inline-flex">
                  <Button variant="ghost" size="sm" className="h-9 px-3.5 text-sm font-medium">
                    Log in
                  </Button>
                </Link>
                <Link href="/auth/signup">
                  <Button size="sm" className="h-9 px-3 text-xs font-medium md:px-4 md:text-sm">
                    Start free
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <MobileNav navLinks={navLinks} />
    </>
  );
}
