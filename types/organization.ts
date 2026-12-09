import { Timestamp } from 'firebase/firestore';
import { SubscriptionBillingCycle, OrgStatus, SubscriptionPlan } from '@/lib/constants';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  description: string;
  logoURL: string | null;
  coverURL: string | null;
  adminIds: string[];
  pendingAdminEmails?: string[];
  memberIds: string[];
  createdAt: Timestamp;
  status: OrgStatus;
  country: string;
  category: string;

  brandColor?: string;

  // Subscription settings
  subscriptionPlan: SubscriptionPlan;
  subscriptionBillingCycle?: SubscriptionBillingCycle;
  subscriptionMonths?: number;
  subscriptionStartDate?: Timestamp;
  subscriptionEndDate?: Timestamp;

  // Email/SMTP settings (optional — org can configure custom SMTP)
  smtpHost?: string | null;
  smtpPort?: number | null;
  smtpUser?: string | null;
  smtpPass?: string | null;
  smtpFromEmail?: string | null;
  smtpFromName?: string | null;

  // Payout settings (org bank details for receiving funds)
  bankName?: string | null;
  bankAccountName?: string | null;
  bankAccountNumber?: string | null;
  swiftCode?: string | null;
  bankAddress?: string | null;

  // Branding settings (for emails and public pages)
  websiteUrl?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  footerText?: string | null;
}
