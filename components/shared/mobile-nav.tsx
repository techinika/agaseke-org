'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Building2, Home, Layers, Tag, HelpCircle, LogIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { useAuthStore } from '@/store/auth-store';
import { cn } from '@/lib/utils';

interface MobileNavLink {
  href: string;
  label: string;
}

interface MobileNavProps {
  navLinks?: MobileNavLink[];
}

export function MobileNav({ navLinks: _navLinks }: MobileNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile } = useAuthStore();

  const items = [
    { href: '/', label: 'Home', icon: Home, active: pathname === '/' },
    { href: '/#features', label: 'Features', icon: Layers, active: false },
    { href: '/pricing', label: 'Pricing', icon: Tag, active: pathname === '/pricing' },
    { href: '/#faq', label: 'FAQ', icon: HelpCircle, active: false },
  ];

  return (
    <>
      {/* Compact mobile top-bar actions (navigation lives at the bottom thumb zone) */}
      <div className="flex items-center gap-1.5 md:hidden">
        <ThemeToggle />
        {user ? (
          <Link href="/org">
            <Button size="sm" variant="outline" className="h-9 px-3 text-xs">
              <Building2 className="mr-1.5 size-3.5 text-primary" />
              {profile?.displayName?.split(' ')[0] || 'Workspace'}
            </Button>
          </Link>
        ) : (
          <Link href="/auth/signup">
            <Button size="sm" className="h-9 px-3 text-xs">
              Start free
            </Button>
          </Link>
        )}
      </div>

      {/* Bottom-stuck mobile navigation bar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border/80 bg-background/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="Mobile navigation"
      >
        <div className="grid h-15 grid-cols-5">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'relative flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium transition-colors',
                item.active
                  ? 'text-primary before:absolute before:inset-x-4 before:top-0 before:h-0.5 before:bg-primary'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <item.icon className="size-4" />
              <span>{item.label}</span>
            </Link>
          ))}
          {user ? (
            <button
              type="button"
              onClick={() => router.push('/org')}
              className={cn(
                'relative flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium transition-colors',
                pathname.startsWith('/org')
                  ? 'text-primary before:absolute before:inset-x-4 before:top-0 before:h-0.5 before:bg-primary'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Building2 className="size-4" />
              <span>Orgs</span>
            </button>
          ) : (
            <Link
              href="/auth/login"
              className={cn(
                'relative flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium transition-colors',
                pathname.startsWith('/auth')
                  ? 'text-primary before:absolute before:inset-x-4 before:top-0 before:h-0.5 before:bg-primary'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <LogIn className="size-4" />
              <span>Log in</span>
            </Link>
          )}
        </div>
      </nav>
    </>
  );
}
