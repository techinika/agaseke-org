import { AuthGuard } from '@/components/shared/auth-guard';
import { OrgSidebar } from '@/components/shared/org-sidebar';
import { AdminMainContent } from '@/components/shared/admin-main-content';
import { OrgFaviconSync } from '@/components/shared/brand-color-wrapper';
import { fetchOrgBySlug } from '@/lib/firebase/server';

interface MemberLayoutProps {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}

export default async function MemberLayout({ children, params }: MemberLayoutProps) {
  const { slug } = await params;
  const org = await fetchOrgBySlug(slug);
  const orgName = org?.name || slug;
  return (
    <AuthGuard>
      <OrgFaviconSync logoURL={org?.logoURL ?? null} />
      <div className="flex min-h-screen flex-col lg:flex-row">
        <OrgSidebar orgSlug={slug} orgName={orgName} orgLogoURL={org?.logoURL ?? null} />
        <AdminMainContent>{children}</AdminMainContent>
      </div>
    </AuthGuard>
  );
}
