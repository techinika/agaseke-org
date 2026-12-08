import Link from 'next/link';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { QuorumLogo } from '@/components/shared/quorum-logo';

export function PublicFooter() {
  return (
    <footer className="border-t border-border/80 bg-muted/25">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link href="/" className="inline-flex items-center">
              <QuorumLogo size="sm" />
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
              White-labeled membership management, campaign fundraising, and encrypted community rooms for civic organizations.
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground">
              Platform
            </p>
            <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
              <li>
                <Link href="/#how-it-works" className="transition-colors hover:text-foreground">
                  How it works
                </Link>
              </li>
              <li>
                <Link href="/#features" className="transition-colors hover:text-foreground">
                  Capabilities
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="transition-colors hover:text-foreground">
                  Pricing
                </Link>
              </li>
              <li>
                <Link href="/#faq" className="transition-colors hover:text-foreground">
                  FAQ
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground">
              Account &amp; Legal
            </p>
            <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
              <li>
                <Link href="/auth/signup" className="transition-colors hover:text-foreground">
                  Create organization
                </Link>
              </li>
              <li>
                <Link href="/auth/login" className="transition-colors hover:text-foreground">
                  Sign in
                </Link>
              </li>
              <li>
                <Link href="/terms" className="transition-colors hover:text-foreground">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="transition-colors hover:text-foreground">
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-border/70 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} Quorum. All rights reserved.</p>
          <div className="flex items-center gap-3">
            <ThemeToggle showLabel className="md:hidden" />
            <p className="font-mono">USD Card Processing via PesaPal</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
