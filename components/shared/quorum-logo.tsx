import { cn } from '@/lib/utils';

interface QuorumMarkProps {
  className?: string;
}

export function QuorumMark({ className }: QuorumMarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn('size-6 shrink-0', className)}
    >
      <rect width="32" height="32" rx="8" fill="#FF0000" />
      <circle cx="15" cy="15" r="7.25" stroke="#FFFFFF" strokeWidth="3" />
      <path d="M17.2 17.2L23.5 23.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="15" cy="15" r="2" fill="#FFFFFF" />
    </svg>
  );
}

interface QuorumLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
  wordmarkClassName?: string;
}

const markSizes = {
  xs: 'size-4',
  sm: 'size-6',
  md: 'size-7',
  lg: 'size-8',
};

const textSizes = {
  xs: 'text-sm',
  sm: 'text-lg',
  md: 'text-xl',
  lg: 'text-2xl',
};

export function QuorumLogo({
  size = 'md',
  showWordmark = true,
  className,
  wordmarkClassName,
}: QuorumLogoProps) {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-2 whitespace-nowrap', className)}>
      <QuorumMark className={markSizes[size]} />
      {showWordmark && (
        <span
          className={cn(
            'font-display font-bold tracking-tight text-foreground',
            textSizes[size],
            wordmarkClassName
          )}
        >
          Quorum<span className="text-[#FF0000]">.</span>
        </span>
      )}
    </span>
  );
}
