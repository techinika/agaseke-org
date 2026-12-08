'use client';

import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { Button } from '@/components/ui/button';
import { Loader2, ShieldAlert } from 'lucide-react';

interface AdminGuardProps {
  children: ReactNode;
}

export function AdminGuard({ children }: AdminGuardProps) {
  const params = useParams();
  const router = useRouter();
  const { user, profile, isLoading: authLoading } = useAuthStore();
  const slug = params?.slug as string | undefined;
  const { data: org, isLoading: orgLoading } = useOrganizationBySlug(slug ?? '');

  const isLoading = authLoading || orgLoading;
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

  return <>{children}</>;
}
