'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Room } from '@/types/room';

interface CreateRoomDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: {
    name: string;
    description: string;
    type: Room['type'];
    allowedTierIds: string[];
  }) => Promise<void>;
  isSubmitting: boolean;
  editingRoom?: Room | null;
  tiers?: { id: string; name: string }[];
}

function RoomFormContent({
  editingRoom,
  tiers,
  onSubmit,
  isSubmitting,
  onOpenChange,
}: {
  editingRoom: Room | null | undefined;
  tiers: { id: string; name: string }[];
  onSubmit: (data: { name: string; description: string; type: Room['type']; allowedTierIds: string[] }) => Promise<void>;
  isSubmitting: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [name, setName] = useState(editingRoom?.name ?? '');
  const [description, setDescription] = useState(editingRoom?.description ?? '');
  const [type, setType] = useState<Room['type']>(editingRoom?.type ?? 'general');
  const [allowedTierIds, setAllowedTierIds] = useState<string[]>(editingRoom?.allowedTierIds ?? []);

  function toggleTier(tierId: string) {
    setAllowedTierIds((prev) =>
      prev.includes(tierId) ? prev.filter((id) => id !== tierId) : [...prev, tierId]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || isSubmitting) return;
    await onSubmit({
      name: name.trim(),
      description: description.trim(),
      type,
      allowedTierIds: type === 'tier_restricted' ? allowedTierIds : [],
    });
  }

  return (
    <form onSubmit={handleSubmit}>
      <DialogHeader>
        <DialogTitle>{editingRoom ? 'Edit chat room' : 'Create chat room'}</DialogTitle>
        <DialogDescription>
          {editingRoom ? 'Update room settings and access permissions.' : 'Create a new room for members to communicate.'}
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4 py-4">
        <div className="space-y-2">
          <Label htmlFor="room-name">Room name</Label>
          <Input
            id="room-name"
            placeholder="e.g. announcements"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="room-desc">Description (optional)</Label>
          <Textarea
            id="room-desc"
            placeholder="What is this room for?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="room-type">Room type</Label>
          <Select
            value={type}
            onValueChange={(v) => {
              setType(v as Room['type']);
              if (v !== 'tier_restricted') setAllowedTierIds([]);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select room type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="general">General — visible to everyone</SelectItem>
              <SelectItem value="members_only">Members only — active members</SelectItem>
              <SelectItem value="tier_restricted">
                Tier restricted — specific tiers
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <AnimatePresence initial={false}>
          {type === 'tier_restricted' && (
            <motion.div
              key="tier-restricted-fields"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-2"
            >
              <Label>Allowed membership tiers</Label>
              {tiers.length === 0 ? (
                <p className="text-sm text-muted-foreground">No tiers available. Create membership tiers first.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {tiers.map((tier) => (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => toggleTier(tier.id)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        allowedTierIds.includes(tier.id)
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input hover:border-primary/50 hover:bg-primary/5'
                      }`}
                    >
                      {tier.name}
                    </button>
                  ))}
                </div>
              )}
              {allowedTierIds.length === 0 && (
                <p className="text-xs text-muted-foreground">Select at least one tier to restrict access.</p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={!name.trim() || isSubmitting || (type === 'tier_restricted' && allowedTierIds.length === 0)}
        >
          {isSubmitting ? (
            <Loader2 className="mr-2 size-4 animate-spin" />
          ) : null}
          {editingRoom ? 'Save changes' : 'Create room'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function CreateRoomDialog({
  open,
  onOpenChange,
  onSubmit,
  isSubmitting,
  editingRoom,
  tiers = [],
}: CreateRoomDialogProps) {
  const [formSession, setFormSession] = useState(0);
  const contentKey = `${editingRoom?.id ?? '__new__'}-${formSession}`;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => onOpenChange(nextOpen)}
      onExitComplete={() => {
        if (!open) {
          setFormSession((n) => n + 1);
        }
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <RoomFormContent
          key={contentKey}
          editingRoom={editingRoom}
          tiers={tiers}
          onSubmit={onSubmit}
          isSubmitting={isSubmitting}
          onOpenChange={onOpenChange}
        />
      </DialogContent>
    </Dialog>
  );
}
