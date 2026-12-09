'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RichTextEditor } from '@/components/shared/rich-text-editor';
import { PlatformFeePayer, SubscriptionPlan } from '@/lib/constants';
import { calculateFee, getPlatformFeeRate } from '@/lib/fees';

const campaignSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  goalAmount: z.coerce.number().min(100, 'Goal must be at least $100'),
  endDate: z.string().optional(),
  platformFeePayer: z.enum(['org', 'donor']),
  withdrawalTrigger: z.enum(['target_reached', 'anytime']),
});

type CampaignFormData = z.infer<typeof campaignSchema>;

export interface CampaignSubmitData {
  title: string;
  description: string;
  goalAmount: number;
  endDate: string | null;
  platformFeePayer: PlatformFeePayer;
  withdrawalTrigger: 'target_reached' | 'anytime';
}

interface CampaignFormFieldsProps {
  defaultValues?: Partial<CampaignFormData>;
  onSubmit: (data: CampaignSubmitData) => Promise<void>;
  onCancel: () => void;
  submitLabel: string;
  submittingLabel: string;
  plan?: SubscriptionPlan;
}

export function CampaignFormFields({ defaultValues, onSubmit, onCancel, submitLabel, submittingLabel, plan = 'starter' }: CampaignFormFieldsProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CampaignFormData>({
    resolver: zodResolver(campaignSchema),
    defaultValues: {
      title: '',
      description: '',
      goalAmount: 0,
      endDate: '',
      platformFeePayer: 'org',
      withdrawalTrigger: 'anytime',
      ...defaultValues,
    },
  });

  const goalAmount = Number(watch('goalAmount')) || 0;
  const descriptionValue = watch('description');
  const feeRate = getPlatformFeeRate(plan);
  const feePercent = Math.round(feeRate * 100);
  const orgPaysFees = goalAmount > 0 ? calculateFee(goalAmount, 'org', plan) : null;
  const donorPaysFees = goalAmount > 0 ? calculateFee(goalAmount, 'donor', plan) : null;

  async function onFormSubmit(data: CampaignFormData) {
    setIsSubmitting(true);
    await onSubmit({
      title: data.title,
      description: data.description,
      goalAmount: data.goalAmount,
      endDate: data.endDate ?? null,
      platformFeePayer: data.platformFeePayer,
      withdrawalTrigger: data.withdrawalTrigger,
    });
    setIsSubmitting(false);
  }

  return (
    <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="title">Campaign title</Label>
        <Input id="title" placeholder="e.g. School Building Fund" {...register('title')} />
        {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
      </div>
      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <RichTextEditor
          value={descriptionValue}
          onChange={(html) => setValue('description', html, { shouldValidate: true })}
          placeholder="Tell donors what this campaign supports..."
          minHeight="200px"
        />
        {errors.description && <p className="text-xs text-destructive">{errors.description.message}</p>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="goalAmount">Goal amount ($)</Label>
          <Input id="goalAmount" type="number" min={100} {...register('goalAmount')} />
          {errors.goalAmount && <p className="text-xs text-destructive">{errors.goalAmount.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="endDate">End date (optional)</Label>
          <Input id="endDate" type="date" {...register('endDate')} />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Platform fee payer</Label>
        <p className="text-xs text-muted-foreground">
          Quorum charges a {feePercent}% platform fee on your current plan. Choose who pays it.
        </p>
        <div className="flex flex-col sm:flex-row gap-4">
          <label className="flex items-center gap-2 rounded-lg border p-3 flex-1 cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/5">
            <input
              type="radio"
              value="org"
              {...register('platformFeePayer')}
              className="accent-primary"
            />
            <div>
              <span className="text-sm font-medium">Organization pays</span>
              <p className="text-xs text-muted-foreground mt-0.5">
                {orgPaysFees
                  ? `You receive ${orgPaysFees.orgReceives.toLocaleString()} USD, platform deducts ${orgPaysFees.platformFee.toLocaleString()} USD`
                  : 'Fee deducted from donations'}
              </p>
            </div>
          </label>
          <label className="flex items-center gap-2 rounded-lg border p-3 flex-1 cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/5">
            <input
              type="radio"
              value="donor"
              {...register('platformFeePayer')}
              className="accent-primary"
            />
            <div>
              <span className="text-sm font-medium">Donor pays</span>
              <p className="text-xs text-muted-foreground mt-0.5">
                {donorPaysFees
                  ? `Donor pays ${donorPaysFees.totalToPay.toLocaleString()} USD, you receive ${donorPaysFees.orgReceives.toLocaleString()} USD`
                  : `${feePercent}% added at checkout`}
              </p>
            </div>
          </label>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Withdrawal settings</Label>
        <p className="text-xs text-muted-foreground">
          Choose when campaign funds can be withdrawn to your bank account.
        </p>
        <div className="flex flex-col sm:flex-row gap-4">
          <label className="flex items-center gap-2 rounded-lg border p-3 flex-1 cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/5">
            <input
              type="radio"
              value="anytime"
              {...register('withdrawalTrigger')}
              className="accent-primary"
            />
            <div>
              <span className="text-sm font-medium">Withdraw anytime</span>
              <p className="text-xs text-muted-foreground mt-0.5">
                Access funds as donations come in
              </p>
            </div>
          </label>
          <label className="flex items-center gap-2 rounded-lg border p-3 flex-1 cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/5">
            <input
              type="radio"
              value="target_reached"
              {...register('withdrawalTrigger')}
              className="accent-primary"
            />
            <div>
              <span className="text-sm font-medium">When goal is reached</span>
              <p className="text-xs text-muted-foreground mt-0.5">
                Funds unlock when campaign reaches its target
              </p>
            </div>
          </label>
        </div>
      </div>
      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
          {isSubmitting ? submittingLabel : submitLabel}
        </Button>
      </div>
    </form>
  );
}
