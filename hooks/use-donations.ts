import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { queryDocuments, addDocument } from '@/lib/firebase/firestore';
import { COLLECTIONS } from '@/lib/constants';
import { Donation } from '@/types/donation';
import { where, orderBy, limit } from 'firebase/firestore';

export function useDonations(orgId: string, limitCount = 500) {
  return useQuery({
    queryKey: ['donations', orgId, limitCount],
    queryFn: () =>
      queryDocuments<Donation>(
        COLLECTIONS.DONATIONS,
        where('orgId', '==', orgId),
        orderBy('createdAt', 'desc'),
        limit(limitCount)
      ),
    enabled: !!orgId,
  });
}

export function useCreateDonation(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: Omit<Donation, 'id'>) =>
      addDocument(COLLECTIONS.DONATIONS, { ...data, orgId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['donations', orgId] });
    },
  });
}
