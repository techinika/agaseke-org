import { useQuery } from '@tanstack/react-query';
import { where } from 'firebase/firestore';
import { queryDocuments } from '@/lib/firebase/firestore';
import { COLLECTIONS } from '@/lib/constants';
import { Organization } from '@/types/organization';
import { AppUser } from '@/types/user';

export function useAllOrganizations(enabled = true) {
  return useQuery({
    queryKey: ['organizations', 'all'],
    queryFn: () =>
      queryDocuments<Organization>(COLLECTIONS.ORGANIZATIONS),
    enabled,
    retry: 2,
  });
}

export function useSuperAdminUsers(enabled = true) {
  return useQuery({
    queryKey: ['users', 'super-admins'],
    queryFn: () =>
      queryDocuments<AppUser>(COLLECTIONS.USERS, where('isAdmin', '==', true)),
    enabled,
    retry: 2,
  });
}
