import { SUBSCRIPTION_PRICING, type PlatformFeePayer, type SubscriptionPlan } from './constants';

export interface FeeBreakdown {
  totalToPay: number;
  platformFee: number;
  orgReceives: number;
}

function roundCents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateFee(amount: number, feePayer: PlatformFeePayer, plan: SubscriptionPlan = 'starter'): FeeBreakdown {
  const safeAmount = Math.max(0, roundCents(amount));
  const feeRate = SUBSCRIPTION_PRICING[plan].platformFeeRate;
  if (feePayer === 'org') {
    const totalToPay = safeAmount;
    const platformFee = roundCents(safeAmount * feeRate);
    const orgReceives = roundCents(safeAmount - platformFee);
    return { totalToPay, platformFee, orgReceives };
  }
  const orgReceives = safeAmount;
  const totalToPay = Math.ceil((safeAmount / (1 - feeRate)) * 100) / 100;
  const platformFee = roundCents(totalToPay - orgReceives);
  return { totalToPay, platformFee, orgReceives };
}

export function getPlatformFeeRate(plan: SubscriptionPlan): number {
  return SUBSCRIPTION_PRICING[plan].platformFeeRate;
}
