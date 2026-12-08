'use client';

import Link from 'next/link';

export default function PublicOrgFooter() {
  return (
    <footer className="border-t border-border/70 bg-background pb-20 pt-5 sm:py-4">
      <div className="mx-auto flex max-w-6xl items-center justify-center px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <span>Powered by</span>
          <span className="font-display font-semibold text-foreground">
            Quorum<span className="text-primary">.</span>
          </span>
        </Link>
      </div>
    </footer>
  );
}
