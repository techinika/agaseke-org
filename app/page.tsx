import Link from 'next/link';
import {
  ArrowRight,
  ChevronDown,
  CreditCard,
  Lock,
  Mail,
  MessageSquare,
  Shield,
  TrendingUp,
  Check,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PublicNav } from '@/components/shared/public-nav';
import { PublicFooter } from '@/components/shared/public-footer';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Quorum — Membership & Donation Platform for Organizations',
  description:
    'Manage memberships, collect donations, and build community with Quorum. White-labeled platform for nonprofits with tiered memberships, campaign tracking, encrypted chat, and card payments.',
  openGraph: {
    title: 'Quorum — Membership & Donation Platform',
    description:
      'Manage memberships, collect donations, and build community. White-labeled platform for nonprofits.',
    url: process.env.NEXT_PUBLIC_APP_URL || 'https://quorum-org-app.vercel.app',
    siteName: 'Quorum',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Quorum — Membership & Donation Platform',
    description:
      'Manage memberships, collect donations, and build community. White-labeled platform for nonprofits.',
  },
};

const steps = [
  {
    number: '01',
    title: 'Register your organization',
    description:
      'Add your name, location, brand color, and logo in under five minutes. No credit card required to launch.',
  },
  {
    number: '02',
    title: 'Define tiers, goals, and rooms',
    description:
      'Set monthly or annual membership plans, publish donation campaigns with real-time targets, and open private rooms.',
  },
  {
    number: '03',
    title: 'Share one white-labeled portal',
    description:
      'Supporters join, give by Visa or Mastercard, receive automatic receipts, and enter encrypted discussions under your brand.',
  },
];

const audienceStories = [
  {
    category: 'Nonprofits & NGOs',
    title: 'Direct donor stewardship without spreadsheets',
    description:
      'Run multi-campaign drives, track recurring contributions, and keep supporters aligned inside private updates.',
    image: '/images/impact-learning.jpg',
    alt: 'Volunteers mentoring students inside a community learning center',
    highlights: ['Campaign progress tracking', 'Automated receipts', 'Direct bank payouts'],
  },
  {
    category: 'Churches & Congregations',
    title: 'Consistent giving and fellowship in one home',
    description:
      'Accept offerings online, maintain an organized congregation directory, and host quiet small-group channels.',
    image: '/images/impact-hall.jpg',
    alt: 'Community members conversing inside a sunlit timber civic hall',
    highlights: ['Congregation rolls', 'Recurring offerings', 'Small group rooms'],
  },
  {
    category: 'Schools & Alumni Chapters',
    title: 'Keep graduating cohorts connected globally',
    description:
      'Collect annual alumni dues from anywhere in the world, fund scholarship campaigns, and coordinate reunions.',
    image: '/images/impact-alumni.jpg',
    alt: 'Alumni and faculty talking outdoors in a sunlit campus courtyard',
    highlights: ['Tiered alumni dues', 'Scholarship drives', 'Role-based admins'],
  },
];

const faqs = [
  {
    q: 'How much does Quorum cost?',
    a: 'Starter is free for organizations with up to 500 members, with a 10% platform fee on transactions. Growth is $99/month (500–1,000 members) and Enterprise is $199/month (1,000+ members), both lowering the platform fee to 5%. You decide whether your organization absorbs the fee or passes it to the payer.',
  },
  {
    q: 'What payment methods do you support?',
    a: 'We process Visa, Mastercard, and major international cards in USD via PesaPal so members and diaspora supporters can contribute securely from anywhere.',
  },
  {
    q: 'Can members use Quorum without installing an app?',
    a: 'Yes. Every organization portal runs cleanly in any mobile or desktop browser, and supports optional Progressive Web App installation with zero app-store friction.',
  },
  {
    q: 'How is organization data and chat protected?',
    a: 'Rooms support AES-GCM 256-bit encrypted messaging. Card credentials never touch Quorum servers — all payment processing runs directly through PesaPal.',
  },
  {
    q: 'Are public pages white-labeled to our organization?',
    a: 'Yes. Every plan applies your logo, brand palette, custom slug, bank payout details, and optional custom SMTP mail server so supporters experience your institution first.',
  },
  {
    q: 'What about offline members or manual contributions?',
    a: 'Admins can register members manually and record offline contributions directly in the workspace ledger so your member roster remains complete.',
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background pb-16 md:pb-0">
      <PublicNav />

      <main className="flex-1">
        {/* ───── Asymmetric Editorial Hero ───── */}
        <section className="border-b border-border/80">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
            <div className="lg:col-span-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                Nonprofits &middot; Congregations &middot; Alumni &amp; Civic Groups
              </p>
              <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.06] tracking-tight text-foreground sm:text-5xl lg:text-[3.35rem]">
                Run your organization on one clear ledger.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Manage tiered memberships, collect global card donations, and host encrypted community discussions — white-labeled to your brand and free up to 500 members.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link href="/auth/signup">
                  <Button size="lg" className="w-full sm:w-auto">
                    Start free
                    <ArrowRight className="size-4" />
                  </Button>
                </Link>
                <Link href="#how-it-works">
                  <Button variant="outline" size="lg" className="w-full sm:w-auto">
                    See how it works
                  </Button>
                </Link>
              </div>

              <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-2 border-t border-border/70 pt-5 text-xs text-muted-foreground sm:flex sm:flex-wrap sm:items-center">
                <span className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-primary" /> No credit card to start
                </span>
                <span className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-primary" /> Global Visa &amp; Mastercard
                </span>
                <span className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-primary" /> Direct bank payouts
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-border/80 bg-zinc-900">
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-900">
                  <img
                    src="/images/hero-civic.jpg"
                    alt="Community organization leaders collaborating around a sunlit wooden table"
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/80 bg-card px-5 py-3.5 text-xs">
                  <span className="font-medium text-foreground">
                    White-labeled portals for civic institutions
                  </span>
                  <span className="font-mono text-muted-foreground tabular-nums">
                    Starter &middot; $0/mo &middot; &le;500 members
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* ───── Quantified Ledger Strip ───── */}
          <div className="border-t border-border/80 bg-muted/25">
            <div className="mx-auto grid max-w-7xl divide-y divide-border/80 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
              <div className="px-6 py-6 sm:px-8">
                <p className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  5 min
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Guided launch from signup to public portal
                </p>
              </div>
              <div className="px-6 py-6 sm:px-8">
                <p className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  500
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Active members included free on Starter
                </p>
              </div>
              <div className="px-6 py-6 sm:px-8">
                <p className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  5% – 10%
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Platform fee, configurable org or payer side
                </p>
              </div>
              <div className="px-6 py-6 sm:px-8">
                <p className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  AES-256
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  End-to-end encrypted member chat &amp; SMTP secrets
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ───── Problem vs Quorum Contrast ───── */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Why switch
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                Stop stitching spreadsheets, receipts, and group chats together.
              </h2>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-border/80 bg-card p-6 sm:p-8">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  Fragmented operations
                </p>
                <div className="mt-5 divide-y divide-border/70">
                  <div className="py-4 first:pt-0">
                    <h3 className="text-sm font-semibold text-foreground">Outdated member rolls</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Paper ledgers and stale spreadsheets make renewal tracking and capacity checks guesswork.
                    </p>
                  </div>
                  <div className="py-4">
                    <h3 className="text-sm font-semibold text-foreground">Missed international support</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Cash-only or manual transfers turn away diaspora donors and recurring card supporters.
                    </p>
                  </div>
                  <div className="py-4 last:pb-0">
                    <h3 className="text-sm font-semibold text-foreground">Noisy unverified threads</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Critical governance notices vanish in public chat apps with no tier-based access control.
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-primary/30 bg-card p-6 sm:p-8">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">
                  With Quorum
                </p>
                <div className="mt-5 divide-y divide-border/70">
                  <div className="py-4 first:pt-0">
                    <h3 className="text-sm font-semibold text-foreground">Automated membership lifecycle</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Tiered plans, renewal reminders, automatic expiry checks, and manual cash entries in one registry.
                    </p>
                  </div>
                  <div className="py-4">
                    <h3 className="text-sm font-semibold text-foreground">Direct USD card checkout</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Visa and Mastercard donations reconciled in real time with bank withdrawal requests from $10.
                    </p>
                  </div>
                  <div className="py-4 last:pb-0">
                    <h3 className="text-sm font-semibold text-foreground">White-labeled rooms &amp; custom email</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Encrypted discussions scoped by tier plus branded confirmations sent through your own SMTP server.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ───── Bento Capabilities ───── */}
        <section id="features" className="border-t border-border/80 bg-muted/20 py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
                  Capabilities
                </p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                  Built as a calm institutional workspace.
                </h2>
              </div>
              <Link href="/pricing">
                <Button variant="outline" size="sm">
                  Compare plans
                </Button>
              </Link>
            </div>

            <div className="mt-10 grid gap-5 lg:grid-cols-3">
              {/* Wide Card 1: Membership Tiers */}
              <div className="flex flex-col justify-between rounded-xl border border-border/80 bg-card p-6 lg:col-span-2">
                <div>
                  <h3 className="text-lg font-semibold tracking-tight">Tiered membership directory</h3>
                  <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
                    Configure monthly, annual, or one-time plans with custom benefits, automated 3-day renewal reminders, and full status tracking.
                  </p>
                </div>
                <div className="mt-6 overflow-hidden rounded-lg border border-border/70 bg-muted/30 text-xs">
                  <div className="grid grid-cols-3 border-b border-border/70 px-4 py-2 font-semibold uppercase tracking-wider text-muted-foreground">
                    <span>Tier</span>
                    <span>Billing</span>
                    <span className="text-right">Dues (USD)</span>
                  </div>
                  <div className="divide-y divide-border/60 bg-card">
                    <div className="grid grid-cols-3 items-center px-4 py-2.5">
                      <span className="font-medium text-foreground">Sustaining Patron</span>
                      <span className="text-muted-foreground">Monthly</span>
                      <span className="text-right font-mono font-medium tabular-nums">$25.00</span>
                    </div>
                    <div className="grid grid-cols-3 items-center px-4 py-2.5">
                      <span className="font-medium text-foreground">Standard Member</span>
                      <span className="text-muted-foreground">Yearly</span>
                      <span className="text-right font-mono font-medium tabular-nums">$120.00</span>
                    </div>
                    <div className="grid grid-cols-3 items-center px-4 py-2.5">
                      <span className="font-medium text-foreground">Student Fellow</span>
                      <span className="text-muted-foreground">One-time</span>
                      <span className="text-right font-mono font-medium tabular-nums">$15.00</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Tall Card 2: Campaigns */}
              <div className="flex flex-col justify-between rounded-xl border border-border/80 bg-card p-6">
                <div>
                  <h3 className="text-lg font-semibold tracking-tight">Goal-based campaigns</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    Publish rich-text fundraisers with deadlines, real-time raised totals, and flexible withdrawal triggers.
                  </p>
                </div>
                <div className="mt-6 rounded-lg border border-border/70 bg-muted/25 p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">Community Library Fund</span>
                    <span className="font-mono text-primary tabular-nums">82%</span>
                  </div>
                  <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full w-[82%] bg-primary" />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between font-mono text-xs text-muted-foreground tabular-nums">
                    <span>$12,300 raised</span>
                    <span>$15,000 goal</span>
                  </div>
                </div>
              </div>

              {/* Card 3: Encrypted Rooms */}
              <div className="rounded-xl border border-border/80 bg-card p-6">
                <div className="mb-4 flex size-9 items-center justify-center rounded-lg border border-border/70 bg-muted/40">
                  <MessageSquare className="size-4 text-primary" />
                </div>
                <h3 className="text-base font-semibold tracking-tight">Encrypted member rooms</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Create open civic lounges, member-only channels, or tier-restricted rooms protected with AES-GCM encryption.
                </p>
              </div>

              {/* Wide Card 4: Payments & Withdrawals */}
              <div className="grid gap-6 rounded-xl border border-border/80 bg-card p-6 sm:grid-cols-2 lg:col-span-2">
                <div>
                  <div className="mb-4 flex size-9 items-center justify-center rounded-lg border border-border/70 bg-muted/40">
                    <CreditCard className="size-4 text-primary" />
                  </div>
                  <h3 className="text-base font-semibold tracking-tight">Card payments &amp; bank payouts</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    Accept Visa and Mastercard globally through PesaPal in USD. Configure bank account and SWIFT details to request withdrawals from $10.
                  </p>
                </div>
                <div className="flex flex-col justify-center gap-3 border-t border-border/70 pt-4 text-xs sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
                  <div className="flex items-center gap-2.5 text-muted-foreground">
                    <TrendingUp className="size-4 shrink-0 text-primary" />
                    <span>Live revenue breakdowns and reconciliation</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-muted-foreground">
                    <Shield className="size-4 shrink-0 text-primary" />
                    <span>Super, Finance, and Community admin roles</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-muted-foreground">
                    <Mail className="size-4 shrink-0 text-primary" />
                    <span>Branded receipts via Resend or custom SMTP</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-muted-foreground">
                    <Lock className="size-4 shrink-0 text-primary" />
                    <span>Encrypted SMTP credentials &amp; role guards</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ───── How It Works (Editorial Chapters) ───── */}
        <section id="how-it-works" className="border-t border-border/80 py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
                Setup
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                From signup to live portal in three steps.
              </h2>
            </div>

            <div className="mt-12 grid divide-y divide-border/80 rounded-xl border border-border/80 bg-card md:grid-cols-3 md:divide-x md:divide-y-0">
              {steps.map((step) => (
                <div key={step.number} className="p-6 sm:p-8">
                  <p className="font-mono text-xs font-semibold tracking-[0.16em] text-primary">
                    STEP {step.number}
                  </p>
                  <h3 className="mt-3 text-lg font-semibold tracking-tight">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ───── Who Uses Quorum (Bespoke Documentary Showcase) ───── */}
        <section className="border-t border-border/80 bg-muted/20 py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Built for real institutions
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                Designed around how civic communities operate.
              </h2>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-3">
              {audienceStories.map((story) => (
                <article
                  key={story.category}
                  className="flex flex-col overflow-hidden rounded-xl border border-border/80 bg-card"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-zinc-900">
                    <img
                      src={story.image}
                      alt={story.alt}
                      className="h-full w-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">
                      {story.category}
                    </p>
                    <h3 className="mt-1.5 text-lg font-semibold tracking-tight">{story.title}</h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                      {story.description}
                    </p>
                    <ul className="mt-5 space-y-1.5 border-t border-border/70 pt-4 text-xs text-muted-foreground">
                      {story.highlights.map((item) => (
                        <li key={item} className="flex items-center gap-2">
                          <Check className="size-3.5 shrink-0 text-primary" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ───── FAQ ───── */}
        <section id="faq" className="border-t border-border/80 py-16 sm:py-24">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
            <div className="lg:col-span-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
                Questions
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight">
                Frequently asked
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Clear answers on pricing, card processing, white-labeling, and data protection.
              </p>
            </div>
            <div className="space-y-3 lg:col-span-8">
              {faqs.map((faq) => (
                <details
                  key={faq.q}
                  className="group rounded-xl border border-border/80 bg-card transition-colors open:border-border"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 text-sm font-medium">
                    <span>{faq.q}</span>
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="border-t border-border/70 px-6 py-4 text-sm leading-relaxed text-muted-foreground">
                    {faq.a}
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ───── Final CTA ───── */}
        <section className="border-t border-border/80 bg-muted/25 py-16 sm:py-24">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
            <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              Bring your organization&apos;s members and giving into one place.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base text-muted-foreground">
              Launch your white-labeled portal today on the free Starter plan — upgrade only when your community grows past 500 active members.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/auth/signup">
                <Button size="lg">
                  Create your organization
                  <ArrowRight className="size-4" />
                </Button>
              </Link>
              <Link href="/auth/login">
                <Button variant="outline" size="lg">
                  Sign in
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
