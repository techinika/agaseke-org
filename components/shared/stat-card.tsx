import { cn } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  description?: string;
  trend?: { value: number; positive: boolean };
  className?: string;
}

export function StatCard({ title, value, icon: Icon, description, trend, className }: StatCardProps) {
  return (
    <div
      className={cn(
        'flex flex-col justify-between rounded-xl border border-border/80 bg-card p-5 text-card-foreground',
        className
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
          {title}
        </p>
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40">
          <Icon className="size-4 text-primary" />
        </div>
      </div>
      <div className="mt-3.5">
        <p className="text-2xl font-semibold tracking-tight tabular-nums sm:text-[26px]">
          {value}
        </p>
        {(description || trend) && (
          <div className="mt-1.5 flex items-center gap-2">
            {trend && (
              <span
                className={cn(
                  'font-mono text-xs font-medium tabular-nums',
                  trend.positive ? 'text-success' : 'text-destructive'
                )}
              >
                {trend.positive ? '+' : ''}
                {trend.value}%
              </span>
            )}
            {description && (
              <span className="truncate text-xs text-muted-foreground">{description}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
