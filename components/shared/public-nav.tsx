'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Building2, LogOut, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { MobileNav } from '@/components/shared/mobile-nav';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { useAuthStore } from '@/store/auth-store';
import { logOut } from '@/lib/firebase/auth';
import { toast } from 'sonner';

const navLinks = [
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/#features', label: 'Capabilities' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/#faq', label: 'FAQ' },
];

export function PublicNav() {
  const router = useRouter();
  const { user, profile } = useAuthStore();

  async function handleLogout() {
    const { error } = await logOut();
    if (error) {
      toast.error(error);
      return;
    }
    router.push('/');
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/80 bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap">
          <span className="font-display text-xl font-bold tracking-tight text-foreground">
            Quorum<span className="text-primary">.</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="shrink-0 whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <ThemeToggle />
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger className="flex h-10 items-center gap-2 rounded-lg border border-border/70 bg-card px-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted outline-none">
                <Avatar size="sm">
                  {user.photoURL || profile?.photoURL ? (
                    <AvatarImage
                      src={user.photoURL || profile?.photoURL || ''}
                      alt={profile?.displayName || user.displayName || ''}
                      referrerPolicy="no-referrer"
                    />
                  ) : null}
                  <AvatarFallback>
                    {(profile?.displayName || user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="max-w-[140px] truncate">
                  {profile?.displayName || user.displayName || user.email}
                </span>
                <ChevronDown className="size-3.5 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={8}>
                <DropdownMenuItem onClick={() => router.push('/org')}>
                  <Building2 className="size-4" />
                  Organizations
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={handleLogout}>
                  <LogOut className="size-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Link href="/auth/login">
                <Button variant="ghost" size="sm" className="h-9 px-3.5 text-sm font-medium">
                  Log in
                </Button>
              </Link>
              <Link href="/auth/signup">
                <Button size="sm" className="h-9 px-4 text-sm font-medium">
                  Start free
                </Button>
              </Link>
            </>
          )}
        </div>

        <MobileNav navLinks={navLinks} />
      </div>
    </header>
  );
}
