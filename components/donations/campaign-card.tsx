'use client';

import { Campaign } from '@/types/campaign';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RichTextContent } from '@/components/shared/rich-text-content';
import { Pencil, Trash2, EyeOff, CheckCircle2, Calendar, Target, Percent } from 'lucide-react';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { CURRENCY } from '@/lib/constants';

interface CampaignCardProps {
  campaign: Campaign;
  feeRate?: number;
  onEdit: (campaign: Campaign) => void;
  onToggleActive: (campaign: Campaign) => void;
  onDelete: (campaign: Campaign) => void;
}

export function CampaignCard({ campaign, feeRate = 0.1, onEdit, onToggleActive, onDelete }: CampaignCardProps) {
  const progress = campaign.goalAmount > 0
    ? Math.min(Math.round((campaign.raisedAmount / campaign.goalAmount) * 100), 100)
    : 0;

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-lg font-semibold tracking-tight truncate">{campaign.title}</h3>
              {!campaign.isActive && (
                <Badge variant="outline" className="text-xs shrink-0">
                  <EyeOff className="mr-1 size-3" />
                  Inactive
                </Badge>
              )}
            </div>
            <div className="mt-1.5 text-sm text-muted-foreground line-clamp-2">
              <RichTextContent html={campaign.description} />
            </div>
          </div>
          <div className="flex shrink-0 gap-1">
            <Button variant="ghost" size="icon-xs" onClick={() => onEdit(campaign)} aria-label={`Edit ${campaign.title}`}>
              <Pencil className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => onToggleActive(campaign)}
              aria-label={campaign.isActive ? `Deactivate ${campaign.title}` : `Activate ${campaign.title}`}
            >
              {campaign.isActive ? <EyeOff className="size-4" /> : <CheckCircle2 className="size-4 text-success" />}
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => onDelete(campaign)}
              className="text-destructive hover:text-destructive"
              aria-label={`Delete ${campaign.title}`}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5 font-mono tabular-nums text-foreground">
            <Target className="size-3.5 text-primary" />
            <span className="font-semibold">
              {campaign.raisedAmount.toLocaleString()} / {campaign.goalAmount.toLocaleString()} {CURRENCY}
            </span>
          </div>
          <div className="flex items-center gap-1.5 tabular-nums">
            <Calendar className="size-3.5" />
            <span>
              {format(campaign.startDate.toDate(), 'MMM d')}
              {campaign.endDate ? ` – ${format(campaign.endDate.toDate(), 'MMM d, yyyy')}` : ' – Ongoing'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 font-mono tabular-nums">
            <Percent className="size-3.5" />
            <span>
              {campaign.platformFeePayer === 'org' ? 'Org absorbs' : 'Donor covers'} {Math.round(feeRate * 100)}% fee
            </span>
          </div>
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn('h-full rounded-full transition-all', progress >= 100 ? 'bg-success' : 'bg-primary')}
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="mt-1.5 font-mono text-xs tabular-nums text-muted-foreground">{progress}% of goal raised</p>
      </CardContent>
    </Card>
  );
}
