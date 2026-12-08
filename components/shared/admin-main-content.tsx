'use client';

import { cn } from '@/lib/utils';
import { useUIStore } from '@/store/ui-store';

export function AdminMainContent({ children }: { children: React.ReactNode }) {
  const { sidebarOpen } = useUIStore();

  return (
    <main
      className={cn(
        'flex-1 overflow-auto bg-background transition-all duration-200',
        sidebarOpen ? 'lg:pl-64' : 'sm:pl-14'
      )}
    >
      <div className="mx-auto max-w-7xl px-4 pb-12 pt-20 sm:px-6 lg:px-10 lg:pt-9">
        {children}
      </div>
    </main>
  );
}
