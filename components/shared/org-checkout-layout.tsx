import { ReactNode } from 'react';
import { Organization } from '@/types/organization';
import { BrandColorWrapper } from '@/components/shared/brand-color-wrapper';
import PublicOrgHeader from '@/components/shared/public-org-header';
import PublicOrgFooter from '@/components/shared/public-org-footer';

interface OrgCheckoutLayoutProps {
  org: Organization | null | undefined;
  slug: string;
  children: ReactNode;
}

export function OrgCheckoutLayout({ org, slug, children }: OrgCheckoutLayoutProps) {
  if (!org) return <>{children}</>;
  return (
    <BrandColorWrapper org={org}>
      <div className="flex min-h-screen flex-col bg-background">
        <PublicOrgHeader org={org} slug={slug} />
        <div className="flex-1">{children}</div>
        <PublicOrgFooter />
      </div>
    </BrandColorWrapper>
  );
}
