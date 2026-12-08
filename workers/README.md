# Quorum Cloudflare Workers

This directory contains the 5 Cloudflare Workers powering payments, file uploads, transactional email, subscriptions, and scheduled cron jobs.

## Workers

- `quorum-payments` — PesaPal v3 checkout initiation, IPN webhooks, payment finalization, and pending transaction reconciliation.
- `quorum-uploads` — Authenticated multipart image upload/delete and public serving via Cloudflare R2 (`quorum-assets`).
- `quorum-comm` — Branded transactional email delivery via Resend.
- `quorum-subscriptions` — Multi-month subscription pricing, plan changes, renewals, and expiration.
- `quorum-cron` — Daily scheduled tasks (`0 6 * * *` UTC) triggering reconciliation, payment reminders, membership expiry, and subscription renewals/expiry.
- `shared/` — Shared Firebase ID token verification helper (`jose` JWKS verification).

## Automated GitHub Actions Deployment

Pushes to `main` touching `workers/**` or `.github/workflows/deploy-workers.yml` automatically typecheck and deploy only the modified workers (or all 5 if `workers/shared/` or the workflow file changes). You can also trigger a manual deploy from the **Actions** tab.

### Required GitHub Repository Secrets

Configure these under **Settings → Secrets and variables → Actions**:

- `CLOUDFLARE_API_TOKEN` — Cloudflare API token with **Workers Scripts: Edit** and **Account Settings: Read** (plus **Workers R2 Storage: Edit** if managing R2 bindings).
- `CLOUDFLARE_ACCOUNT_ID` — Your Cloudflare Account ID.

## Required Cloudflare Runtime Secrets (per Worker)

Set runtime secrets once per worker using `wrangler secret put <NAME>` inside each worker directory:

| Worker | Secrets |
| --- | --- |
| `quorum-payments` | `PESAPAL_CONSUMER_KEY`, `PESAPAL_CONSUMER_SECRET`, `PESAPAL_IPN_URL_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY`, `CRON_SECRET`, `API_KEY` |
| `quorum-comm` | `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY`, `API_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL` |
| `quorum-subscriptions` | `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY`, `API_KEY`, `CRON_SECRET` |
| `quorum-cron` | `CRON_SECRET`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY`, `API_KEY` |
| `quorum-uploads` | *(Uses `R2_BUCKET` binding `quorum-assets` and `FIREBASE_PROJECT_ID` var; ensure the `quorum-assets` R2 bucket exists before deploying.)* |
