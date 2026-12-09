'use client';

import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface QueryErrorBannerProps {
  message?: string;
  onRetry?: () => void;
  isRetrying?: boolean;
  className?: string;
}

export function QueryErrorBanner({
  message = 'Unable to load some workspace data. Check your connection or permissions and try again.',
  onRetry,
  isRetrying = false,
  className,
}: QueryErrorBannerProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm sm:flex-row sm:items-center sm:justify-between',
        className
      )}
    >
      <div className="flex items-start gap-2.5 text-destructive">
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
        <p className="leading-relaxed">{message}</p>
      </div>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          disabled={isRetrying}
          className="shrink-0 self-start sm:self-center"
        >
          <RefreshCw className={cn('size-3.5', isRetrying && 'animate-spin')} />
          Retry
        </Button>
      )}
    </div>
  );
}
