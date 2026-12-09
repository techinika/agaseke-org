'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, MessageSquare, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import PublicOrgHeader from '@/components/shared/public-org-header';
import PublicOrgFooter from '@/components/shared/public-org-footer';
import { EmptyState } from '@/components/shared/empty-state';
import { QueryErrorBanner } from '@/components/shared/query-error-banner';
import { RoomList } from '@/components/rooms/room-list';
import { ChatView } from '@/components/rooms/chat-view';
import { CreateRoomDialog } from '@/components/rooms/create-room-dialog';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { useRooms, useRoomMessages, useSendMessage, useCreateRoom, useUpdateRoom, useDeleteRoom } from '@/hooks/use-rooms';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { useAuthStore } from '@/store/auth-store';
import { useUserMembership } from '@/hooks/use-memberships';
import { useTiers } from '@/hooks/use-tiers';
import { Room } from '@/types/room';
import { toast } from 'sonner';
import { BrandColorWrapper } from '@/components/shared/brand-color-wrapper';
import { OrgNotFound } from '@/components/shared/org-not-found';
import type { OrgServerData } from '@/lib/firebase/server';
import type { Organization } from '@/types/organization';

interface PublicChatClientProps {
  slug: string;
  initialOrg: OrgServerData | null;
}

export default function PublicChatClient({ slug, initialOrg }: PublicChatClientProps) {
  const router = useRouter();
  const { user, profile } = useAuthStore();
  const { data: queryOrg, isLoading: orgLoading } = useOrganizationBySlug(slug);
  const org = (queryOrg ?? initialOrg) as Organization | null | undefined;
  const orgId = org?.id ?? '';
  const { data: membership, isLoading: membershipLoading } = useUserMembership(orgId, user?.uid ?? '');
  const isAdmin = !!user && (!!profile?.isAdmin || !!org?.adminIds?.includes(user.uid));
  const isMember = (!!membership && membership.status === 'active') || isAdmin;

  const { data: rooms, isLoading: roomsLoading, isError: roomsError, refetch: refetchRooms } = useRooms(orgId);
  const { data: tiers } = useTiers(orgId);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [showMobileList, setShowMobileList] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [roomToDelete, setRoomToDelete] = useState<Room | null>(null);

  const activeRoom = rooms?.find((r) => r.id === selectedRoomId) ?? null;

  const { messages, isLoading: messagesLoading, error: messagesError } = useRoomMessages(
    orgId,
    activeRoom?.id ?? null
  );

  const sendMessage = useSendMessage(orgId, activeRoom?.id ?? '');
  const createRoom = useCreateRoom(orgId);
  const updateRoom = useUpdateRoom(orgId);
  const deleteRoom = useDeleteRoom(orgId);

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

  if ((orgLoading && !org) || (!!user && membershipLoading)) {
    return (
      <div className="min-h-screen bg-background">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <Skeleton className="h-96 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!org) {
    return <OrgNotFound />;
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <PublicOrgHeader org={org} slug={slug} />
        <div className="mx-auto flex w-full max-w-lg flex-1 items-center px-4 py-16">
          <EmptyState
            className="w-full"
            icon={MessageSquare}
            title="Sign in required"
            description="Sign in to join member discussions inside encrypted rooms."
            action={
              <Button onClick={() => router.push(`/auth/login?redirect=/org/${slug}/chat`)}>
                Sign in
              </Button>
            }
          />
        </div>
        <PublicOrgFooter />
      </div>
    );
  }

  if (!isMember) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <PublicOrgHeader org={org} slug={slug} />
        <div className="mx-auto flex w-full max-w-lg flex-1 items-center px-4 py-16">
          <EmptyState
            className="w-full"
            icon={MessageSquare}
            title="Members only"
            description={`You need an active membership with ${org.name} to enter community rooms.`}
            action={
              <Button onClick={() => router.push(`/org/${slug}/join`)}>
                Join {org.name}
              </Button>
            }
          />
        </div>
        <PublicOrgFooter />
      </div>
    );
  }

  return (
    <BrandColorWrapper org={org}>
      <div className="flex min-h-screen flex-col bg-background">
        <PublicOrgHeader org={org} slug={slug} />
        <div className="mx-auto w-full max-w-6xl flex-1 space-y-4 px-4 py-6 sm:px-6 lg:px-8">
          {(roomsError || messagesError) && (
            <QueryErrorBanner
              message={messagesError || 'Unable to load chat rooms. Please retry.'}
              onRetry={() => refetchRooms()}
            />
          )}
          <div className="flex h-[calc(100dvh-13rem)] min-h-[440px] overflow-hidden rounded-xl border border-border/80 bg-card md:h-[calc(100vh-12rem)]">
            <div className={`w-full shrink-0 border-r border-border/80 bg-muted/20 sm:w-68 ${showMobileList ? 'block' : 'hidden sm:block'}`}>
              <RoomList
                rooms={rooms ?? []}
                selectedRoomId={activeRoom?.id ?? null}
                onSelect={handleSelectRoom}
                canCreate={isAdmin}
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
        </div>
        <PublicOrgFooter />
      </div>

      {isAdmin && (
        <>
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
        </>
      )}
    </BrandColorWrapper>
  );
}
