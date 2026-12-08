'use client';

import { cn } from '@/lib/utils';
import { useUIStore } from '@/store/ui-store';

export function AdminMainContent({ children }: { children: React.ReactNode }) {
  const { sidebarOpen } = useUIStore();

  return (
    <main
      className={cn(
        'flex-1 min-w-0 overflow-auto bg-background transition-all duration-200',
        sidebarOpen ? 'lg:pl-64' : 'lg:pl-14'
      )}
    >
      <div className="mx-auto max-w-7xl px-4 pb-24 pt-5 sm:px-6 lg:px-10 lg:pb-12 lg:pt-9">
        {children}
      </div>
    </main>
  );
}
