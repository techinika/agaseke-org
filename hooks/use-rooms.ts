import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  queryDocuments,
  addDocument,
  updateDocument,
  deleteDocument,
} from '@/lib/firebase/firestore';
import { getDb } from '@/lib/firebase/client';
import { COLLECTIONS, SUBCOLLECTIONS } from '@/lib/constants';
import { Room, ChatMessage } from '@/types/room';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  limit,
} from 'firebase/firestore';

function roomsPath(orgId: string) {
  return `${COLLECTIONS.ORGANIZATIONS}/${orgId}/${SUBCOLLECTIONS.ROOMS}`;
}

function messagesPath(orgId: string, roomId: string) {
  return `${roomsPath(orgId)}/${roomId}/${SUBCOLLECTIONS.MESSAGES}`;
}

export function useRooms(orgId: string) {
  return useQuery({
    queryKey: ['rooms', orgId],
    queryFn: () =>
      queryDocuments<Room>(roomsPath(orgId), orderBy('createdAt', 'asc')),
    enabled: !!orgId,
  });
}

export function useRoomMessages(orgId: string, roomId: string | null) {
  const activeKey = orgId && roomId ? `${orgId}:${roomId}` : null;
  const [snapshotState, setSnapshotState] = useState<{
    key: string | null;
    messages: ChatMessage[];
    error: string | null;
  }>({ key: null, messages: [], error: null });

  useEffect(() => {
    if (!orgId || !roomId) return;

    const currentKey = `${orgId}:${roomId}`;
    const db = getDb();
    const q = query(
      collection(db, messagesPath(orgId, roomId)),
      orderBy('createdAt', 'asc'),
      limit(200)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const msgs = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            senderId: data.senderId,
            senderName: data.senderName,
            senderPhotoURL: data.senderPhotoURL ?? null,
            content: data.content,
            imageURL: data.imageURL ?? undefined,
            createdAt: data.createdAt,
            edited: data.edited ?? false,
          } as ChatMessage;
        });
        setSnapshotState({ key: currentKey, messages: msgs, error: null });
      },
      (err) => {
        setSnapshotState({
          key: currentKey,
          messages: [],
          error: err instanceof Error ? err.message : 'Failed to load messages',
        });
      }
    );

    return unsubscribe;
  }, [orgId, roomId]);

  if (!activeKey) {
    return { messages: [], isLoading: false, error: null };
  }

  if (snapshotState.key !== activeKey) {
    return { messages: [], isLoading: true, error: null };
  }

  return { messages: snapshotState.messages, isLoading: false, error: snapshotState.error };
}

export function useSendMessage(orgId: string, roomId: string) {
  return useMutation({
    mutationFn: async (data: Omit<ChatMessage, 'id' | 'createdAt'>) => {
      if (!roomId) throw new Error('No room selected');
      const cleanData = Object.fromEntries(
        Object.entries(data).filter(([, v]) => v !== undefined)
      );
      return addDocument(messagesPath(orgId, roomId), cleanData);
    },
  });
}

export function useCreateRoom(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: {
      name: string;
      description: string;
      type: Room['type'];
      allowedTierIds: string[];
      createdBy?: string;
    }) => {
      if (!orgId) throw new Error('Organization not loaded');
      return addDocument(roomsPath(orgId), {
        name: data.name,
        description: data.description,
        type: data.type,
        allowedTierIds: data.allowedTierIds,
        createdBy: data.createdBy ?? '',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rooms', orgId] });
    },
  });
}

export function useUpdateRoom(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      roomId,
      data,
    }: {
      roomId: string;
      data: Partial<Room>;
    }) => {
      if (!orgId) throw new Error('Organization not loaded');
      return updateDocument(`${roomsPath(orgId)}/${roomId}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rooms', orgId] });
    },
  });
}

export function useDeleteRoom(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (roomId: string) => {
      if (!orgId) throw new Error('Organization not loaded');
      return deleteDocument(`${roomsPath(orgId)}/${roomId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rooms', orgId] });
    },
  });
}
