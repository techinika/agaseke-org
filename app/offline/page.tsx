import Link from 'next/link';
import { WifiOff } from 'lucide-react';
import { logger } from '@/lib/logger';
import { Button } from '@/components/ui/button';

export default function OfflinePage() {
  logger.warn('page:offline', 'Offline page rendered — user is offline');
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
      <div className="flex size-14 items-center justify-center rounded-xl border border-border/80 bg-muted/40">
        <WifiOff className="size-6 text-muted-foreground" />
      </div>
      <h1 className="mt-5 font-display text-2xl font-semibold tracking-tight">You&apos;re offline</h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
        Check your internet connection and try again. Cached pages remain accessible while offline.
      </p>
      <Link href="/org" className="mt-6">
        <Button>Go to Organizations</Button>
      </Link>
    </div>
  );
}
