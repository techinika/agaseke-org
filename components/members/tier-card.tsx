'use client';

import { Tier } from '@/types/membership';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { GripVertical, Pencil, Trash2, EyeOff, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CURRENCY_SYMBOL } from '@/lib/constants';

interface TierCardProps {
  tier: Tier;
  feeRate?: number;
  onEdit: (tier: Tier) => void;
  onToggleActive: (tier: Tier) => void;
  onDelete: (tier: Tier) => void;
  dragHandleProps?: Record<string, unknown>;
  isDragging?: boolean;
}

export function TierCard({ tier, feeRate = 0.1, onEdit, onToggleActive, onDelete, dragHandleProps, isDragging }: TierCardProps) {
  return (
    <Card className={cn('relative', isDragging && 'opacity-50 shadow-lg')}>
      <CardContent className="flex items-start gap-4 p-5 sm:items-center">
        <div className="mt-1 cursor-grab text-muted-foreground hover:text-foreground sm:mt-0" {...dragHandleProps}>
          <GripVertical className="size-4" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-base font-semibold">{tier.name}</span>
            {!tier.isActive && (
              <Badge variant="outline" className="text-xs text-muted-foreground">
                <EyeOff className="mr-1 size-3" />
                Inactive
              </Badge>
            )}
          </div>
          {tier.description && (
            <p className="mt-0.5 text-sm text-muted-foreground line-clamp-1">{tier.description}</p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums text-muted-foreground">
            <span className="font-mono font-semibold text-foreground">
              {tier.price <= 0
                ? 'Free'
                : `${CURRENCY_SYMBOL}${tier.price.toLocaleString()} / ${tier.billingCycle === 'one_time' ? 'once' : tier.billingCycle}`}
            </span>
            {tier.price > 0 && (
              <>
                <span aria-hidden="true">&middot;</span>
                <span>
                  {tier.platformFeePayer === 'org' ? 'Org absorbs' : 'Member pays'} {Math.round(feeRate * 100)}% fee
                </span>
              </>
            )}
          </div>
          {tier.benefits.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
              {tier.benefits.map((b, i) => (
                <span key={i} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <CheckCircle2 className="size-3.5 shrink-0 text-success" />
                  {b}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="flex shrink-0 gap-1">
          <Button variant="ghost" size="icon-xs" onClick={() => onEdit(tier)} aria-label={`Edit ${tier.name}`} title="Edit tier">
            <Pencil className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => onToggleActive(tier)}
            aria-label={tier.isActive ? `Deactivate ${tier.name}` : `Activate ${tier.name}`}
            title={tier.isActive ? 'Deactivate' : 'Activate'}
          >
            {tier.isActive ? <EyeOff className="size-4" /> : <CheckCircle2 className="size-4 text-success" />}
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => onDelete(tier)}
            aria-label={`Delete ${tier.name}`}
            title="Delete tier"
            className="text-destructive hover:text-destructive"
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
