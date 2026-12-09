import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { collectionGroup, getDocs, limit, orderBy, query, Timestamp, where } from 'firebase/firestore';
import { getDb } from '@/lib/firebase/client';
import { queryDocuments, addDocument, updateDocument } from '@/lib/firebase/firestore';
import { COLLECTIONS } from '@/lib/constants';
import { Withdrawal, WithdrawalStatus } from '@/types/withdrawal';

const WITHDRAWALS = 'withdrawals';

function withdrawalsPath(orgId: string) {
  return `${COLLECTIONS.ORGANIZATIONS}/${orgId}/${WITHDRAWALS}`;
}

export function useWithdrawals(orgId: string) {
  return useQuery({
    queryKey: ['withdrawals', orgId],
    queryFn: () =>
      queryDocuments<Withdrawal>(withdrawalsPath(orgId), orderBy('requestedAt', 'desc')),
    enabled: !!orgId,
  });
}

export function useAllWithdrawals(enabled = true) {
  return useQuery({
    queryKey: ['withdrawals', 'all'],
    queryFn: async () => {
      const db = getDb();
      const q = query(collectionGroup(db, WITHDRAWALS), limit(200));
      const snap = await getDocs(q);
      const rows = snap.docs.map((d) => {
        const data = d.data() as Omit<Withdrawal, 'id'>;
        const parentOrgId = d.ref.parent.parent?.id ?? '';
        return {
          ...data,
          id: d.id,
          orgId: data.orgId || parentOrgId,
        } as Withdrawal;
      });
      return rows.sort((a, b) => {
        const aTime = a.requestedAt?.toMillis ? a.requestedAt.toMillis() : 0;
        const bTime = b.requestedAt?.toMillis ? b.requestedAt.toMillis() : 0;
        return bTime - aTime;
      });
    },
    enabled,
    retry: 2,
  });
}

export function usePendingWithdrawals(orgId: string) {
  return useQuery({
    queryKey: ['withdrawals', orgId, 'pending'],
    queryFn: () =>
      queryDocuments<Withdrawal>(
        withdrawalsPath(orgId),
        where('status', 'in', ['pending', 'processing'])
      ),
    enabled: !!orgId,
  });
}

export function useRequestWithdrawal(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: Omit<Withdrawal, 'id' | 'status' | 'processedAt' | 'completedAt' | 'failureReason'>) =>
      addDocument(withdrawalsPath(orgId), { ...data, status: 'pending' as const }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['withdrawals'] });
    },
  });
}

export function useUpdateWithdrawal(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ withdrawalId, data }: { withdrawalId: string; data: Partial<Withdrawal> }) => {
      await updateDocument(`${withdrawalsPath(orgId)}/${withdrawalId}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['withdrawals'] });
    },
  });
}

export function useUpdateAnyWithdrawal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      orgId,
      withdrawalId,
      status,
      failureReason,
    }: {
      orgId: string;
      withdrawalId: string;
      status: WithdrawalStatus;
      failureReason?: string;
    }) => {
      const payload: Partial<Withdrawal> = { status };
      if (status === 'processing') {
        payload.processedAt = Timestamp.now();
      } else if (status === 'completed') {
        payload.completedAt = Timestamp.now();
      } else if (status === 'failed') {
        payload.failureReason = failureReason?.trim() || 'Declined by platform administrator';
      }
      await updateDocument(`${withdrawalsPath(orgId)}/${withdrawalId}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['withdrawals'] });
    },
  });
}
