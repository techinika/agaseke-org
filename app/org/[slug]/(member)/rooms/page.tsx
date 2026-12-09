'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { QueryErrorBanner } from '@/components/shared/query-error-banner';
import { RoomList } from '@/components/rooms/room-list';
import { ChatView } from '@/components/rooms/chat-view';
import { CreateRoomDialog } from '@/components/rooms/create-room-dialog';
import { useRooms, useRoomMessages, useSendMessage, useCreateRoom, useUpdateRoom, useDeleteRoom } from '@/hooks/use-rooms';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { useAuthStore } from '@/store/auth-store';
import { useTiers } from '@/hooks/use-tiers';
import { Room } from '@/types/room';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';

export default function RoomsPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, profile } = useAuthStore();
  const { data: org } = useOrganizationBySlug(slug);
  const orgId = org?.id ?? '';

  const { data: rooms, isLoading: roomsLoading, isError: roomsError, refetch: refetchRooms } = useRooms(orgId);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const activeRoom = rooms?.find((r) => r.id === selectedRoomId) ?? null;

  const { messages, isLoading: messagesLoading, error: messagesError } = useRoomMessages(
    orgId,
    activeRoom?.id ?? null
  );

  const sendMessage = useSendMessage(orgId, activeRoom?.id ?? '');
  const createRoom = useCreateRoom(orgId);
  const updateRoom = useUpdateRoom(orgId);
  const deleteRoom = useDeleteRoom(orgId);
  const { data: tiers } = useTiers(orgId);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [roomToDelete, setRoomToDelete] = useState<Room | null>(null);
  const [showMobileList, setShowMobileList] = useState(true);

  const isAdmin = !!profile?.isAdmin || !!org?.adminIds?.includes(user?.uid ?? '');

  async function handleSendMessage(content: string, imageURL?: string) {
    if (!user || !activeRoom) return;
    await sendMessage.mutateAsync({
      senderId: user.uid,
      senderName: user.displayName || 'Anonymous',
      senderPhotoURL: user.photoURL,
      content,
      imageURL,
      edited: false,
    });
  }

  async function handleCreateRoom(data: {
    name: string;
    description: string;
    type: Room['type'];
    allowedTierIds: string[];
  }) {
    try {
      await createRoom.mutateAsync({ ...data, createdBy: user?.uid ?? '' });
      toast.success('Room created');
      setDialogOpen(false);
      setEditingRoom(null);
    } catch {
      toast.error('Failed to create room');
    }
  }

  async function handleUpdateRoom(data: {
    name: string;
    description: string;
    type: Room['type'];
    allowedTierIds: string[];
  }) {
    if (!editingRoom) return;
    try {
      await updateRoom.mutateAsync({ roomId: editingRoom.id, data });
      toast.success('Room updated');
      setDialogOpen(false);
      setEditingRoom(null);
    } catch {
      toast.error('Failed to update room');
    }
  }

  async function confirmDeleteRoom() {
    if (!roomToDelete) return;
    try {
      await deleteRoom.mutateAsync(roomToDelete.id);
      if (selectedRoomId === roomToDelete.id) setSelectedRoomId(null);
      toast.success('Room deleted');
      setRoomToDelete(null);
    } catch {
      toast.error('Failed to delete room');
    }
  }

  function handleSelectRoom(room: Room) {
    setSelectedRoomId(room.id);
    setShowMobileList(false);
  }

  return (
    <div className="flex h-[calc(100dvh-11.5rem)] min-h-[460px] flex-col gap-4 lg:h-[calc(100vh-8rem)] lg:gap-5">
      <PageHeader
        eyebrow="Community"
        title="Chat Rooms"
        description="End-to-end encrypted spaces for members and leadership"
      />

      {(roomsError || messagesError) && (
        <QueryErrorBanner
          message={messagesError || 'Unable to load chat rooms. Please retry.'}
          onRetry={() => refetchRooms()}
        />
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden rounded-xl border border-border/80 bg-card">
        <div className={`w-full shrink-0 border-r border-border/80 bg-muted/20 sm:w-64 ${showMobileList ? 'block' : 'hidden sm:block'}`}>
          {!showMobileList && activeRoom && (
            <button
              onClick={() => setShowMobileList(true)}
              className="flex items-center gap-1.5 border-b p-3 text-sm font-medium text-muted-foreground hover:text-foreground sm:hidden"
            >
              <ArrowLeft className="size-4" />
              All rooms
            </button>
          )}
          <RoomList
            rooms={rooms ?? []}
            selectedRoomId={activeRoom?.id ?? null}
            onSelect={handleSelectRoom}
            canCreate={!!isAdmin}
            onCreateClick={() => {
              setEditingRoom(null);
              setDialogOpen(true);
            }}
            isLoading={roomsLoading}
          />
        </div>

        <div className={`min-h-0 flex-1 flex-col ${showMobileList ? 'hidden sm:flex' : 'flex'}`}>
          {activeRoom && (
            <div className="flex items-center justify-between border-b border-border/80 px-3 py-2">
              <button
                onClick={() => { setSelectedRoomId(null); setShowMobileList(true); }}
                className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                title="All rooms"
              >
                <ArrowLeft className="size-3.5" />
                All rooms
              </button>
              {isAdmin && (
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => {
                      setEditingRoom(activeRoom);
                      setDialogOpen(true);
                    }}
                    title="Edit room"
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setRoomToDelete(activeRoom)}
                    title="Delete room"
                    aria-label="Delete room"
                    className="hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              )}
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-hidden">
            <ChatView
              room={activeRoom}
              messages={messages}
              isMessagesLoading={messagesLoading}
              onSendMessage={handleSendMessage}
              isSending={sendMessage.isPending}
            />
          </div>
        </div>
      </div>

      <CreateRoomDialog
        open={dialogOpen}
        onOpenChange={(open) => { setDialogOpen(open); if (!open) setEditingRoom(null); }}
        onSubmit={editingRoom ? handleUpdateRoom : handleCreateRoom}
        isSubmitting={createRoom.isPending || updateRoom.isPending}
        editingRoom={editingRoom}
        tiers={tiers ?? []}
      />

      <ConfirmDialog
        open={!!roomToDelete}
        onOpenChange={(open) => { if (!open) setRoomToDelete(null); }}
        title="Delete chat room"
        description={`Delete "${roomToDelete?.name ?? ''}"? All messages in this room will become inaccessible.`}
        confirmLabel="Delete room"
        variant="destructive"
        isPending={deleteRoom.isPending}
        onConfirm={confirmDeleteRoom}
      />
    </div>
  );
}
