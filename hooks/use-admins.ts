import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { queryDocuments, addDocument, updateDocument, deleteDocument } from '@/lib/firebase/firestore';
import { COLLECTIONS } from '@/lib/constants';
import { AdminRole, OrgAdmin } from '@/types/admin';
import { Organization } from '@/types/organization';
import { useAuthStore } from '@/store/auth-store';
import { orderBy, where, arrayUnion, arrayRemove, serverTimestamp } from 'firebase/firestore';

const ADMINS = 'admins';

function adminsPath(orgId: string) {
  return `${COLLECTIONS.ORGANIZATIONS}/${orgId}/${ADMINS}`;
}

function orgPath(orgId: string) {
  return `${COLLECTIONS.ORGANIZATIONS}/${orgId}`;
}

export function useOrgAdmins(orgId: string) {
  return useQuery({
    queryKey: ['orgAdmins', orgId],
    queryFn: () =>
      queryDocuments<OrgAdmin>(adminsPath(orgId), orderBy('addedAt', 'desc')),
    enabled: !!orgId,
  });
}

export function useCurrentAdminRole(org: Pick<Organization, 'id' | 'adminIds'> | null | undefined) {
  const { user, profile } = useAuthStore();
  const orgId = org?.id ?? '';
  const isPlatformSuperAdmin = !!profile?.isAdmin;
  const isListedAdmin = !!user && !!org?.adminIds?.includes(user.uid);
  const { data: admins, isLoading: adminsLoading } = useOrgAdmins(
    isListedAdmin && !isPlatformSuperAdmin ? orgId : ''
  );

  const role: AdminRole | null = useMemo(() => {
    if (!user || !org) return null;
    if (isPlatformSuperAdmin) return 'super-admin';
    if (!isListedAdmin) return null;
    const matched = admins?.find((a) => a.uid === user.uid);
    if (matched) return matched.role;
    // Creators or legacy admins in adminIds without an explicit admins subdoc retain full access
    return 'super-admin';
  }, [user, org, isPlatformSuperAdmin, isListedAdmin, admins]);

  return {
    role,
    isLoading: !!orgId && isListedAdmin && !isPlatformSuperAdmin && adminsLoading,
  };
}

export function useAddOrgAdmin(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: Omit<OrgAdmin, 'id'> & { orgName?: string; orgSlug?: string }) => {
      const normalizedEmail = data.email.trim().toLowerCase();
      await addDocument(adminsPath(orgId), { ...data, email: normalizedEmail });

      if (data.uid.startsWith('pending_')) {
        await updateDocument(orgPath(orgId), {
          pendingAdminEmails: arrayUnion(normalizedEmail),
        });
        await addDocument(COLLECTIONS.INVITATIONS, {
          email: normalizedEmail,
          orgId,
          orgName: data.orgName || '',
          orgSlug: data.orgSlug || '',
          role: data.role,
          status: 'pending',
          invitedBy: data.addedBy,
          createdAt: serverTimestamp(),
        });
      } else {
        await updateDocument(orgPath(orgId), { adminIds: arrayUnion(data.uid) });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orgAdmins', orgId] });
      queryClient.invalidateQueries({ queryKey: ['organization', orgId] });
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
      queryClient.invalidateQueries({ queryKey: ['invitations'] });
    },
  });
}

export function useUpdateOrgAdmin(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ adminId, data }: { adminId: string; data: Partial<OrgAdmin> }) => {
      await updateDocument(`${adminsPath(orgId)}/${adminId}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orgAdmins', orgId] });
    },
  });
}

export function useRemoveOrgAdmin(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ adminId, uid, email }: { adminId: string; uid: string; email?: string }) => {
      const normalizedEmail = email?.trim().toLowerCase();
      await deleteDocument(`${adminsPath(orgId)}/${adminId}`);
      await updateDocument(orgPath(orgId), {
        adminIds: arrayRemove(uid),
        ...(normalizedEmail ? { pendingAdminEmails: arrayRemove(normalizedEmail) } : {}),
      });

      // Also delete pending invitation scoped strictly to this organization
      if (uid.startsWith('pending_') && normalizedEmail) {
        const invitations = await queryDocuments<{ id: string }>(
          COLLECTIONS.INVITATIONS,
          where('orgId', '==', orgId),
          where('email', '==', normalizedEmail)
        );
        await Promise.all(
          invitations.map((inv) => deleteDocument(`${COLLECTIONS.INVITATIONS}/${inv.id}`))
        );
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orgAdmins', orgId] });
      queryClient.invalidateQueries({ queryKey: ['organization', orgId] });
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
      queryClient.invalidateQueries({ queryKey: ['invitations'] });
    },
  });
}
