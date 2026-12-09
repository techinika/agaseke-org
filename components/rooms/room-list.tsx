import { MessageSquare, Hash, Lock, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Room } from '@/types/room';

interface RoomListProps {
  rooms: Room[];
  selectedRoomId: string | null;
  onSelect: (room: Room) => void;
  onCreateClick?: () => void;
  canCreate?: boolean;
  isLoading: boolean;
}

const roomTypeIcons = {
  general: MessageSquare,
  members_only: Users,
  tier_restricted: Lock,
} as const;

export function RoomList({
  rooms,
  selectedRoomId,
  onSelect,
  onCreateClick,
  canCreate = true,
  isLoading,
}: RoomListProps) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border/80 px-3 py-2.5">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
          Channels
        </h2>
        {canCreate && onCreateClick && (
          <Button size="xs" onClick={onCreateClick}>
            New
          </Button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-10 animate-pulse rounded-md bg-muted" />
            ))}
          </div>
        ) : rooms.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            <MessageSquare className="mx-auto mb-2 size-7 text-muted-foreground/40" />
            <p>No rooms yet</p>
          </div>
        ) : (
          <div className="space-y-0.5">
            {rooms.map((room) => {
              const Icon = roomTypeIcons[room.type] ?? Hash;
              const isSelected = selectedRoomId === room.id;
              return (
                <button
                  key={room.id}
                  onClick={() => onSelect(room)}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors',
                    isSelected
                      ? 'bg-primary/10 font-medium text-primary'
                      : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="truncate">{room.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
