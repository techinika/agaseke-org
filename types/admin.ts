export type AdminRole = 'super-admin' | 'finance-admin' | 'community-admin';

export type AdminSectionKey =
  | 'dashboard'
  | 'members'
  | 'rooms'
  | 'donations'
  | 'campaigns'
  | 'finance'
  | 'admins'
  | 'subscription'
  | 'settings'
  | 'my-membership';

export interface OrgAdmin {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  addedAt: Date;
  addedBy: string;
}

export const ADMIN_ROLES: { value: AdminRole; label: string; description: string }[] = [
  { value: 'super-admin', label: 'Super Admin', description: 'Full access to all features and settings' },
  { value: 'finance-admin', label: 'Finance Admin', description: 'Access to finance, donations, and reports' },
  { value: 'community-admin', label: 'Community Admin', description: 'Access to members and member engagement' },
];

const ROLE_SECTION_ACCESS: Record<AdminRole, ReadonlySet<AdminSectionKey>> = {
  'super-admin': new Set<AdminSectionKey>([
    'dashboard',
    'members',
    'rooms',
    'donations',
    'campaigns',
    'finance',
    'admins',
    'subscription',
    'settings',
    'my-membership',
  ]),
  'finance-admin': new Set<AdminSectionKey>([
    'dashboard',
    'donations',
    'campaigns',
    'finance',
    'rooms',
    'my-membership',
  ]),
  'community-admin': new Set<AdminSectionKey>([
    'dashboard',
    'members',
    'rooms',
    'my-membership',
  ]),
};

export function canAccessAdminSection(role: AdminRole | null, section: AdminSectionKey): boolean {
  if (!role) {
    return section === 'rooms' || section === 'my-membership';
  }
  return ROLE_SECTION_ACCESS[role].has(section);
}

export function getSectionKeyFromPathname(pathname: string, slug: string): AdminSectionKey | null {
  const prefix = `/org/${slug}/`;
  if (!pathname.startsWith(prefix)) return null;
  const segment = pathname.slice(prefix.length).split('/')[0] ?? '';
  switch (segment) {
    case 'dashboard':
    case 'members':
    case 'rooms':
    case 'donations':
    case 'campaigns':
    case 'finance':
    case 'admins':
    case 'subscription':
    case 'settings':
    case 'my-membership':
      return segment;
    default:
      return null;
  }
}

export function canAccessAdminPath(role: AdminRole | null, pathname: string, slug: string): boolean {
  const section = getSectionKeyFromPathname(pathname, slug);
  if (!section) return true;
  return canAccessAdminSection(role, section);
}
