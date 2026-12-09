import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { queryDocuments, updateDocument, deleteDocument } from '@/lib/firebase/firestore';
import { COLLECTIONS } from '@/lib/constants';
import { Invitation } from '@/types/invitation';
import { where, orderBy, arrayUnion, arrayRemove } from 'firebase/firestore';

export function usePendingInvitations(email: string | undefined) {
  const normalizedEmail = email?.trim().toLowerCase();
  return useQuery({
    queryKey: ['invitations', 'pending', normalizedEmail],
    queryFn: () =>
      queryDocuments<Invitation>(
        COLLECTIONS.INVITATIONS,
        where('email', '==', normalizedEmail),
        where('status', '==', 'pending'),
        orderBy('createdAt', 'desc')
      ),
    enabled: !!normalizedEmail,
  });
}

export function useAcceptInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ invitation, userUid }: { invitation: Invitation; userUid: string }) => {
      const adminsPath = `${COLLECTIONS.ORGANIZATIONS}/${invitation.orgId}/admins`;
      const orgPath = `${COLLECTIONS.ORGANIZATIONS}/${invitation.orgId}`;
      const normalizedEmail = invitation.email.trim().toLowerCase();

      // 1. Promote user on the org doc first (authorized via pendingAdminEmails)
      await updateDocument(orgPath, { adminIds: arrayUnion(userUid) });

      // 2. Replace pending admin UID with the real user UID
      const adminDocs = await queryDocuments<{ id: string; uid: string }>(
        adminsPath,
        where('email', '==', normalizedEmail)
      );
      const pendingAdmin = adminDocs.find((a) => a.uid.startsWith('pending_'));
      if (pendingAdmin) {
        await updateDocument(`${adminsPath}/${pendingAdmin.id}`, { uid: userUid });
      }

      // 3. Remove pending invite tracking & any legacy pending UID from org doc
      await updateDocument(orgPath, {
        pendingAdminEmails: arrayRemove(normalizedEmail),
        ...(pendingAdmin ? { adminIds: arrayRemove(pendingAdmin.uid) } : {}),
      });

      // 4. Mark invitation accepted
      await updateDocument(`${COLLECTIONS.INVITATIONS}/${invitation.id}`, { status: 'accepted' });

      // 5. Ensure invited user has org_admin capability
      await updateDocument(`${COLLECTIONS.USERS}/${userUid}`, { type: 'org_admin' }).catch(() => {});
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['invitations'] });
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
      queryClient.invalidateQueries({ queryKey: ['organization', variables.invitation.orgId] });
      queryClient.invalidateQueries({ queryKey: ['orgAdmins', variables.invitation.orgId] });
      queryClient.invalidateQueries({ queryKey: ['user', variables.userUid] });
    },
  });
}

export function useRejectInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (invitation: Invitation) => {
      const adminsPath = `${COLLECTIONS.ORGANIZATIONS}/${invitation.orgId}/admins`;
      const orgPath = `${COLLECTIONS.ORGANIZATIONS}/${invitation.orgId}`;
      const normalizedEmail = invitation.email.trim().toLowerCase();

      // 1. Delete the pending admin subcollection record first
      const adminDocs = await queryDocuments<{ id: string; uid: string }>(
        adminsPath,
        where('email', '==', normalizedEmail)
      );
      const pendingAdmin = adminDocs.find((a) => a.uid.startsWith('pending_'));
      if (pendingAdmin) {
        await deleteDocument(`${adminsPath}/${pendingAdmin.id}`);
      }

      // 2. Clear pending email tracking on the org doc
      await updateDocument(orgPath, {
        pendingAdminEmails: arrayRemove(normalizedEmail),
      }).catch(() => {});

      // 3. Delete the invitation document
      await deleteDocument(`${COLLECTIONS.INVITATIONS}/${invitation.id}`);
    },
    onSuccess: (_data, invitation) => {
      queryClient.invalidateQueries({ queryKey: ['invitations'] });
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
      queryClient.invalidateQueries({ queryKey: ['orgAdmins', invitation.orgId] });
    },
  });
}
