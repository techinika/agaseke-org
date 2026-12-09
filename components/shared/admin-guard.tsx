'use client';

import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { useCurrentAdminRole } from '@/hooks/use-admins';
import { ADMIN_ROLES, canAccessAdminPath } from '@/types/admin';
import { Button } from '@/components/ui/button';
import { Loader2, ShieldAlert } from 'lucide-react';

interface AdminGuardProps {
  children: ReactNode;
}

export function AdminGuard({ children }: AdminGuardProps) {
  const params = useParams();
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, isLoading: authLoading } = useAuthStore();
  const slug = params?.slug as string | undefined;
  const { data: org, isLoading: orgLoading } = useOrganizationBySlug(slug ?? '');
  const { role, isLoading: roleLoading } = useCurrentAdminRole(org);

  const isLoading = authLoading || orgLoading || roleLoading;
  const isSuperAdmin = !!profile?.isAdmin;
  const isOrgAdmin = !!user && !!org?.adminIds?.includes(user.uid);
  const hasAdminCapability = isOrgAdmin || isSuperAdmin;

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace(slug ? `/auth/login?redirect=/org/${slug}/dashboard` : '/auth/login');
    }
  }, [user, isLoading, router, slug]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  if (org && !hasAdminCapability) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 py-20 text-center">
        <div className="flex size-14 items-center justify-center rounded-xl border bg-muted/50">
          <ShieldAlert className="size-7 text-muted-foreground" />
        </div>
        <h2 className="text-xl font-bold">Admin access required</h2>
        <p className="max-w-sm text-sm text-muted-foreground">
          You are not an administrator of {org.name}. Contact an organization admin for access.
        </p>
        <div className="flex gap-3 pt-2">
          <Link href={slug ? `/org/${slug}` : '/org'}>
            <Button variant="outline" size="sm">View public page</Button>
          </Link>
          <Link href="/org">
            <Button size="sm">My organizations</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (org && slug && hasAdminCapability && !canAccessAdminPath(role, pathname, slug)) {
    const roleLabel = ADMIN_ROLES.find((r) => r.value === role)?.label ?? role ?? 'Admin';
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 py-20 text-center">
        <div className="flex size-14 items-center justify-center rounded-xl border bg-muted/50">
          <ShieldAlert className="size-7 text-primary" />
        </div>
        <h2 className="text-xl font-bold">Section restricted</h2>
        <p className="max-w-sm text-sm text-muted-foreground">
          Your role ({roleLabel}) does not have permission to view this section. Ask a Super Admin to update your role if needed.
        </p>
        <div className="flex gap-3 pt-2">
          <Link href={`/org/${slug}/dashboard`}>
            <Button size="sm">Back to dashboard</Button>
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
