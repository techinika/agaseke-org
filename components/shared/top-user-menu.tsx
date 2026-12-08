'use client';

import { useRouter } from 'next/navigation';
import {
  Building2,
  ChevronDown,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Shield,
  User,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuthStore } from '@/store/auth-store';
import { logOut } from '@/lib/firebase/auth';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface TopUserMenuProps {
  orgSlug?: string;
  isOrgAdmin?: boolean;
  showNameOnDesktop?: boolean;
  className?: string;
}

export function TopUserMenu({
  orgSlug,
  isOrgAdmin,
  showNameOnDesktop = false,
  className,
}: TopUserMenuProps) {
  const router = useRouter();
  const { user, profile } = useAuthStore();

  if (!user) return null;

  const displayName = profile?.displayName || user.displayName || user.email || 'Account';
  const photoURL = user.photoURL || profile?.photoURL || '';
  const initial = displayName.charAt(0).toUpperCase();

  async function handleLogout() {
    const { error } = await logOut();
    if (error) {
      toast.error(error);
      return;
    }
    router.push('/auth/login');
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account menu"
        className={cn(
          'flex h-9 items-center gap-2 rounded-full border border-border/70 bg-card p-1 text-sm font-medium text-foreground transition-colors hover:bg-muted outline-none md:rounded-lg',
          showNameOnDesktop && 'md:h-9 md:px-2.5',
          className
        )}
      >
        <Avatar size="sm">
          {photoURL ? (
            <AvatarImage
              src={photoURL}
              alt={displayName}
              referrerPolicy="no-referrer"
            />
          ) : null}
          <AvatarFallback>{initial}</AvatarFallback>
        </Avatar>
        {showNameOnDesktop && (
          <>
            <span className="hidden max-w-[130px] truncate md:inline">
              {displayName}
            </span>
            <ChevronDown className="hidden size-3.5 text-muted-foreground md:block" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-56">
        <div className="px-2 py-1.5">
          <p className="truncate text-sm font-medium text-foreground">{displayName}</p>
          {user.email && (
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          )}
        </div>
        <DropdownMenuSeparator />
        {orgSlug && (
          <>
            <DropdownMenuItem
              onClick={() =>
                router.push(
                  isOrgAdmin
                    ? `/org/${orgSlug}/dashboard`
                    : `/org/${orgSlug}/my-membership`
                )
              }
            >
              {isOrgAdmin ? (
                <LayoutDashboard className="size-4" />
              ) : (
                <User className="size-4" />
              )}
              {isOrgAdmin ? 'Workspace dashboard' : 'My membership'}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => router.push(`/org/${orgSlug}`)}
            >
              <ExternalLink className="size-4" />
              Public page
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem onClick={() => router.push('/org')}>
          <Building2 className="size-4" />
          My organizations
        </DropdownMenuItem>
        {profile?.isAdmin && (
          <DropdownMenuItem onClick={() => router.push('/admin/organizations')}>
            <Shield className="size-4 text-primary" />
            Super admin panel
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={handleLogout}>
          <LogOut className="size-4" />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
