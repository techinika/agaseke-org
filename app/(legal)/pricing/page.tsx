import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Check, HelpCircle, MessageSquare, Users, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { logger } from '@/lib/logger';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Quorum. Simple, transparent pricing for organizations of all sizes.',
};

const tiers = [
  {
    name: 'Starter',
    price: '$0',
    period: '/month',
    description: 'For emerging nonprofits, clubs, and parishes under 500 members',
    memberLimit: 'Up to 500 members',
    transactionFee: '10%',
    highlight: false,
    features: [
      'Unlimited admin users',
      'Membership tier management',
      'Unlimited donation campaigns',
      'Encrypted chat rooms',
      'Global Visa & Mastercard payments',
      'White-labeled portal (logo & colors)',
      'Bank payout settings',
      'Custom SMTP email delivery',
    ],
    cta: 'Start free',
    ctaHref: '/auth/signup',
  },
  {
    name: 'Growth',
    price: '$99',
    period: '/month',
    description: 'For established organizations scaling past 500 active members',
    memberLimit: '500 – 1,000 members',
    transactionFee: '5%',
    highlight: true,
    features: [
      'Everything in Starter',
      'Reduced 5% platform fee',
      '10% discount on 5+ month billing',
      'Priority support',
      'Up to 1,000 active members',
    ],
    cta: 'Choose Growth',
    ctaHref: '/auth/signup',
  },
  {
    name: 'Enterprise',
    price: '$199',
    period: '/month',
    description: 'For national associations, schools, and large networks',
    memberLimit: '1,000+ members',
    transactionFee: '5%',
    highlight: false,
    features: [
      'Everything in Growth',
      'Reduced 5% platform fee',
      '10% discount on 5+ month billing',
      'Dedicated account onboarding',
      'Unlimited member capacity',
    ],
    cta: 'Choose Enterprise',
    ctaHref: '/auth/signup',
  },
];

const comparisonRows = [
  { label: 'Active member limit', starter: 'Up to 500', growth: 'Up to 1,000', enterprise: 'Unlimited' },
  { label: 'Platform transaction fee', starter: '10%', growth: '5%', enterprise: '5%' },
  { label: 'Fee payer setting (org or donor)', starter: 'Included', growth: 'Included', enterprise: 'Included' },
  { label: 'White-labeled public pages', starter: 'Included', growth: 'Included', enterprise: 'Included' },
  { label: 'Custom SMTP email server', starter: 'Included', growth: 'Included', enterprise: 'Included' },
  { label: 'Bank withdrawal settings', starter: 'Included', growth: 'Included', enterprise: 'Included' },
  { label: '5+ month billing discount', starter: '—', growth: '10% off', enterprise: '10% off' },
];

const faqs = [
  {
    q: 'Is there a free plan?',
    a: 'Yes. The Starter plan is free for organizations with up to 500 active members, with a 10% platform fee on processed transactions.',
  },
  {
    q: 'How does the transaction fee work?',
    a: 'Starter carries a 10% platform fee on donations and memberships. Growth and Enterprise lower the fee to 5%. You choose whether the organization absorbs the fee or passes it to the payer at checkout.',
  },
  {
    q: 'What counts toward the member limit?',
    a: 'Only active members with a membership record count toward your plan capacity. One-time or recurring donors without a membership do not consume member seats.',
  },
  {
    q: 'Do multi-month subscriptions receive a discount?',
    a: 'Yes. Selecting 5 to 12 months when upgrading to Growth or Enterprise automatically applies a 10% subscription discount.',
  },
  {
    q: 'Can we switch plans at any time?',
    a: 'Yes. You can upgrade from your organization subscription console anytime or return to Starter if your member count stays within 500.',
  },
];

export default function PricingPage() {
  logger.info('page:pricing', 'Rendering Pricing page');
  return (
    <>
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 sm:py-16">
        <div className="mb-8">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Back to home
          </Link>
        </div>

        <div className="max-w-3xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
            Pricing
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
            Simple, predictable pricing as your membership grows.
          </h1>
          <p className="mt-4 text-base text-muted-foreground sm:text-lg">
            Every organization starts free with full white-label branding, bank payout settings, and card processing.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-3">
          {tiers.map((tier) => (
            <div
              key={tier.name}
              className={`flex flex-col rounded-xl border bg-card p-6 sm:p-8 ${
                tier.highlight ? 'border-primary' : 'border-border/80'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight">{tier.name}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{tier.description}</p>
                </div>
                {tier.highlight && (
                  <span className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.1em] text-primary">
                    Recommended
                  </span>
                )}
              </div>

              <div className="mt-6 flex items-baseline gap-1 font-mono tabular-nums">
                <span className="text-4xl font-semibold tracking-tight">{tier.price}</span>
                <span className="text-sm text-muted-foreground">{tier.period}</span>
              </div>

              <div className="my-6 space-y-2 border-y border-border/70 py-4 text-sm tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Capacity</span>
                  <span className="font-medium text-foreground">{tier.memberLimit}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Platform fee</span>
                  <span className="font-mono font-semibold text-primary">{tier.transactionFee}</span>
                </div>
              </div>

              <ul className="mb-8 flex-1 space-y-2.5">
                {tier.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5 text-sm text-foreground/90">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <Link href={tier.ctaHref}>
                <Button
                  className="w-full"
                  variant={tier.highlight ? 'default' : 'outline'}
                  size="lg"
                >
                  {tier.cta}
                </Button>
              </Link>
            </div>
          ))}
        </div>

        {/* Plan Comparison Table */}
        <div className="mt-12 overflow-hidden rounded-xl border border-border/80 bg-card">
          <div className="border-b border-border/80 px-6 py-4">
            <h2 className="text-base font-semibold tracking-tight">Plan comparison</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/80 bg-muted/35 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  <th className="px-6 py-3.5">Capability</th>
                  <th className="px-6 py-3.5">Starter ($0)</th>
                  <th className="px-6 py-3.5 text-primary">Growth ($99/mo)</th>
                  <th className="px-6 py-3.5">Enterprise ($199/mo)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {comparisonRows.map((row) => (
                  <tr key={row.label} className="hover:bg-muted/25">
                    <td className="px-6 py-3.5 font-medium text-foreground">{row.label}</td>
                    <td className="px-6 py-3.5 text-muted-foreground">{row.starter}</td>
                    <td className="px-6 py-3.5 font-medium text-foreground">{row.growth}</td>
                    <td className="px-6 py-3.5 text-muted-foreground">{row.enterprise}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="border-t border-border/80 bg-muted/25 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Included on every plan
          </h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            <div className="rounded-xl border border-border/80 bg-card p-6">
              <div className="mb-3 flex size-9 items-center justify-center rounded-lg border border-border/70 bg-muted/40">
                <Zap className="size-4 text-primary" />
              </div>
              <h3 className="font-semibold">Unlimited campaigns</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Run as many donation drives simultaneously as your mission requires.
              </p>
            </div>
            <div className="rounded-xl border border-border/80 bg-card p-6">
              <div className="mb-3 flex size-9 items-center justify-center rounded-lg border border-border/70 bg-muted/40">
                <Users className="size-4 text-primary" />
              </div>
              <h3 className="font-semibold">Direct bank payouts</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Configure bank and SWIFT settlement instructions with no minimum plan tier.
              </p>
            </div>
            <div className="rounded-xl border border-border/80 bg-card p-6">
              <div className="mb-3 flex size-9 items-center justify-center rounded-lg border border-border/70 bg-muted/40">
                <MessageSquare className="size-4 text-primary" />
              </div>
              <h3 className="font-semibold">Encrypted community rooms</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Public, member-only, or tier-restricted rooms with client-side encryption.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="faq" className="border-t border-border/80 py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Pricing questions
          </h2>
          <div className="mt-8 space-y-3">
            {faqs.map((faq) => (
              <details
                key={faq.q}
                className="group rounded-xl border border-border/80 bg-card"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 text-sm font-medium">
                  <span>{faq.q}</span>
                  <HelpCircle className="size-4 shrink-0 text-muted-foreground" />
                </summary>
                <div className="border-t border-border/70 px-6 py-4 text-sm leading-relaxed text-muted-foreground">
                  {faq.a}
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
