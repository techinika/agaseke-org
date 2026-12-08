'use client';

import Link from 'next/link';
import { ThemeToggle } from '@/components/shared/theme-toggle';

interface AuthSplitShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthSplitShell({ title, subtitle, children, footer }: AuthSplitShellProps) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-12">
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-border/80 bg-zinc-950 p-10 text-white lg:col-span-5 lg:flex">
        <div className="relative z-10 flex items-center justify-between">
          <Link href="/" className="font-display text-2xl font-bold tracking-tight text-white">
            Quorum<span className="text-primary">.</span>
          </Link>
        </div>

        <div className="relative z-10 my-auto space-y-6">
          <div className="overflow-hidden rounded-xl border border-white/15 bg-zinc-900">
            <img
              src="/images/hero-civic.jpg"
              alt="Nonprofit and community leaders collaborating"
              className="aspect-[16/10] w-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <blockquote className="space-y-2">
            <p className="font-display text-xl font-medium leading-snug text-white/95">
              One calm ledger for memberships, campaign giving, and encrypted community rooms.
            </p>
            <p className="text-xs text-white/60">
              Free Starter plan up to 500 members &middot; Global Visa &amp; Mastercard checkout
            </p>
          </blockquote>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-5 text-xs text-white/55">
          <span>White-labeled civic portals</span>
          <span className="font-mono">USD &middot; PesaPal</span>
        </div>
      </aside>

      <main className="relative flex flex-col justify-center px-4 py-12 sm:px-8 lg:col-span-7">
        <div className="absolute right-4 top-4 sm:right-8 sm:top-6">
          <ThemeToggle />
        </div>

        <div className="mx-auto w-full max-w-md">
          <div className="mb-8">
            <Link href="/" className="mb-6 inline-block font-display text-2xl font-bold tracking-tight lg:hidden">
              Quorum<span className="text-primary">.</span>
            </Link>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
          </div>

          {children}

          {footer && <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
