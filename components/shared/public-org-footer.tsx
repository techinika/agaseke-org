'use client';

import Link from 'next/link';
import { ThemeToggle } from '@/components/shared/theme-toggle';

export default function PublicOrgFooter() {
  return (
    <footer className="border-t border-border/70 bg-background pb-20 pt-5 md:py-4">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 md:justify-center lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <span>Powered by</span>
          <span className="font-display font-semibold text-foreground">
            Quorum<span className="text-primary">.</span>
          </span>
        </Link>
        <ThemeToggle showLabel className="md:hidden" />
      </div>
    </footer>
  );
}
