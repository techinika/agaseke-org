'use client';

import { useParams } from 'next/navigation';
import { Bell, Calendar, Clock, Mail, RefreshCw, Users, DollarSign, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/shared/page-header';
import { useOrganizationBySlug } from '@/hooks/use-organization';
import { useAuthStore } from '@/store/auth-store';
import { REMINDER_DAYS_BEFORE, MEMBERSHIP_GRACE_PERIOD_DAYS } from '@/lib/constants';

export default function RemindersPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuthStore();
  const { data: org, isLoading } = useOrganizationBySlug(slug);

  if (isLoading) {
    return (
      <div className="space-y-8">
        <PageHeader eyebrow="Automation" title="Automated Reminders" description="Scheduled tasks and notification triggers" />
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  if (!org) {
    return (
      <div className="py-12 text-center">
        <p className="text-muted-foreground">Organization not found.</p>
      </div>
    );
  }

  const isAdmin = org.adminIds.includes(user?.uid ?? '');

  const cronJobs = [
    {
      title: 'Payment Reconciliation',
      description: 'Checks pending transactions against PesaPal and updates their status automatically.',
      icon: RefreshCw,
      schedule: 'Daily at 06:00 UTC',
      endpoint: '/reconcile',
      enabled: true,
    },
    {
      title: 'Payment Reminders',
      description: `Sends email reminders ${REMINDER_DAYS_BEFORE} days before a membership renewal or recurring donation is due.`,
      icon: Bell,
      schedule: 'Daily at 06:00 UTC',
      endpoint: '/payment-reminders',
      enabled: true,
    },
    {
      title: 'Membership Expiry',
      description: `Marks memberships as expired after their renewal date and notifies affected members. Includes a ${MEMBERSHIP_GRACE_PERIOD_DAYS}-day grace period.`,
      icon: Clock,
      schedule: 'Daily at 06:00 UTC',
      endpoint: '/membership-expiry',
      enabled: true,
    },
  ];

  const emailNotifications = [
    {
      title: 'New Donation Receipt',
      description: 'Donors receive a receipt email when their donation is confirmed.',
      icon: DollarSign,
      type: 'Immediate',
    },
    {
      title: 'New Member Confirmation',
      description: 'Members receive a welcome email when their membership payment is confirmed.',
      icon: Users,
      type: 'Immediate',
    },
    {
      title: 'Admin — New Donation Alert',
      description: 'Organization admins are notified when a new donation is received.',
      icon: Mail,
      type: 'Immediate',
    },
    {
      title: 'Admin — New Member Alert',
      description: 'Organization admins are notified when a new member joins.',
      icon: Mail,
      type: 'Immediate',
    },
    {
      title: 'Payment Reminder',
      description: `Reminder email sent ${REMINDER_DAYS_BEFORE} days before a recurring payment is due.`,
      icon: Bell,
      type: `Daily (${REMINDER_DAYS_BEFORE} days before)`,
    },
    {
      title: 'Membership Expiry Notice',
      description: 'Notification sent when a membership expires and access is revoked.',
      icon: Clock,
      type: 'Daily',
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Automation"
        title="Automated Reminders"
        description="Scheduled worker tasks and transactional email notifications"
      />

      {!isAdmin && (
        <p className="text-sm text-muted-foreground">
          Only administrators can view automated reminder schedules.
        </p>
      )}

      <div className="space-y-4">
        <h2 className="font-display text-lg font-semibold">Scheduled Tasks</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cronJobs.map((job) => {
            const Icon = job.icon;
            return (
              <Card key={job.title}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <Icon className="size-4" />
                    </div>
                    <span className="flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                      <Calendar className="size-3" />
                      {job.schedule}
                    </span>
                  </div>
                  <CardTitle className="mt-3 text-sm font-semibold">{job.title}</CardTitle>
                  <CardDescription className="text-xs leading-relaxed">{job.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5 font-medium text-success">
                      <CheckCircle2 className="size-3.5" />
                      {job.enabled ? 'Active' : 'Disabled'}
                    </span>
                    <code className="font-mono">{job.endpoint}</code>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="font-display text-lg font-semibold">Email Notifications</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {emailNotifications.map((notif) => {
            const Icon = notif.icon;
            return (
              <Card key={notif.title}>
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <Icon className="size-4" />
                    </div>
                    <span className="font-mono text-[11px] text-muted-foreground">{notif.type}</span>
                  </div>
                  <CardTitle className="mt-3 text-sm font-semibold">{notif.title}</CardTitle>
                  <CardDescription className="text-xs leading-relaxed">{notif.description}</CardDescription>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-lg">Worker Schedule Reference</CardTitle>
          <CardDescription>
            Automated tasks execute daily via the quorum-cron Cloudflare Worker
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            Scheduled reconciliation, reminders, and expiry checks run automatically at 06:00 UTC via Cloudflare Cron Triggers, or can be invoked manually with your bearer secret.
          </p>
          <div className="rounded-lg border border-border/80 bg-muted/40 p-4 font-mono text-xs space-y-1">
            <p className="text-muted-foreground"># Scheduled daily via quorum-cron (0 6 * * *):</p>
            <p><span className="text-success">POST</span> /reconcile</p>
            <p><span className="text-success">POST</span> /payment-reminders</p>
            <p><span className="text-success">POST</span> /membership-expiry</p>
            <p><span className="text-success">POST</span> /subscription-renewal</p>
            <p><span className="text-success">POST</span> /subscription-expiry</p>
          </div>
          <p>
            Manual triggers must include: <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">Authorization: Bearer &lt;CRON_SECRET&gt;</code>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
