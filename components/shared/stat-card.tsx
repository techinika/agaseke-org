'use client';

import type { ReactNode } from 'react';
import { motion, useReducedMotion, type Variants } from 'framer-motion';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

const kpiGridVariants: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.02,
    },
  },
};

const kpiCardVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.28,
      ease: EASE_OUT_EXPO,
    },
  },
};

interface StatCardGridProps {
  children: ReactNode;
  className?: string;
}

export function StatCardGrid({ children, className }: StatCardGridProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return (
      <div
        className={cn(
          'grid gap-4 grid-cols-[repeat(auto-fill,minmax(240px,1fr))]',
          className
        )}
      >
        {children}
      </div>
    );
  }

  return (
    <motion.div
      variants={kpiGridVariants}
      initial="hidden"
      animate="visible"
      className={cn(
        'grid gap-4 grid-cols-[repeat(auto-fill,minmax(240px,1fr))]',
        className
      )}
    >
      {children}
    </motion.div>
  );
}

interface StatCardItemProps {
  children: ReactNode;
  className?: string;
}

export function StatCardItem({ children, className }: StatCardItemProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div variants={kpiCardVariants} className={className}>
      {children}
    </motion.div>
  );
}

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  description?: string;
  trend?: { value: number; positive: boolean };
  className?: string;
}

export function StatCard({ title, value, icon: Icon, description, trend, className }: StatCardProps) {
  const prefersReducedMotion = useReducedMotion();

  const cardBody = (
    <div
      className={cn(
        'flex h-full flex-col justify-between rounded-xl border border-border/80 bg-card p-5 text-card-foreground transition-colors hover:border-border',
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

  if (prefersReducedMotion) {
    return cardBody;
  }

  return (
    <motion.div variants={kpiCardVariants} className="h-full">
      {cardBody}
    </motion.div>
  );
}
