import {
  Env,
  generateCorrelationId,
  getCorsOrigin,
  getProjectId,
  jsonResp,
  errorResp,
  verifyFirebaseToken,
  getFirebaseAccessToken,
  firestoreGet,
  firestoreQuery,
  firestoreUpdate,
  firestoreCreate,
} from './helpers';
import {
  calculateSubscriptionPrice,
  getSubscriptionEndDate,
  SUBSCRIPTION_PLANS,
  MAX_SUBSCRIPTION_MONTHS,
} from './pricing';

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': getCorsOrigin(request, env),
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, X-API-Key, Authorization',
          'Vary': 'Origin',
        },
      });
    }

    if (method === 'GET' && path === '/health') {
      return jsonResp({ status: 'ok', worker: 'quorum-subscriptions' }, 200, env, request);
    }

    // Cron endpoints — authorized via Bearer token
    if (path === '/renewal-reminder' || path === '/expiry') {
      const authHeader = request.headers.get('Authorization');
      if (!env.CRON_SECRET || authHeader !== `Bearer ${env.CRON_SECRET}`) {
        return errorResp('Unauthorized', 401, env, request);
      }
      if (path === '/renewal-reminder') return handleRenewalReminder(request, env);
      if (path === '/expiry') return handleExpiry(request, env);
    }

    // User-facing endpoints — verified via Firebase ID token (org admin or super admin)
    if (method === 'POST' && path === '/get-info') {
      return handleGetInfo(request, env);
    }
    if (method === 'POST' && path === '/calculate-price') {
      return handleCalculatePrice(request, env);
    }
    if (method === 'POST' && path === '/change-plan') {
      return handleChangePlan(request, env);
    }
    // Internal worker-to-worker endpoints — authorized via X-API-Key
    if (method === 'POST' && path === '/finalize') {
      return handleFinalize(request, env);
    }
    if (method === 'POST' && path === '/handle-failure') {
      return handleFailure(request, env);
    }

    return errorResp('Not found', 404, env, request);
  },
};

export default worker;

function verifyApiKey(request: Request, env: Env): boolean {
  const apiKey = request.headers.get('X-API-Key');
  return !!env.API_KEY && apiKey === env.API_KEY;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHttpUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : '#';
  } catch {
    return '#';
  }
}

async function resolveOrgBySlugOrId(
  slugOrId: string,
  accessToken: string,
  projectId: string
): Promise<(Record<string, unknown> & { id: string }) | null> {
  const bySlug = await firestoreQuery('organizations', 'slug', slugOrId, accessToken, projectId);
  if (bySlug.length > 0) return bySlug[0];
  return firestoreGet('organizations', slugOrId, accessToken, projectId);
}

async function getActiveMemberCount(orgId: string, accessToken: string, projectId: string): Promise<number> {
  const activeMembers = await firestoreQuery('members', 'status', 'active', accessToken, projectId, `organizations/${orgId}`);
  return activeMembers.length;
}

async function isOrgOrSuperAdmin(
  uid: string,
  org: Record<string, unknown>,
  accessToken: string,
  projectId: string
): Promise<boolean> {
  const adminIds = (org.adminIds as string[]) || [];
  if (adminIds.includes(uid)) return true;
  const userDoc = await firestoreGet('users', uid, accessToken, projectId);
  return userDoc?.isAdmin === true;
}

// ─── GET INFO ──────────────────────────────────────────────────────────────────
async function handleGetInfo(request: Request, env: Env): Promise<Response> {
  const cid = generateCorrelationId('si');
  try {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) return errorResp('Unauthorized', 401, env, request);
    const token = authHeader.slice(7);
    const projectId = getProjectId(env);
    const decoded = await verifyFirebaseToken(token, projectId);
    if (!decoded) return errorResp('Invalid token', 401, env, request);

    const body = await request.json();
    const { slug } = body as { slug: string };
    if (!slug) return errorResp('Missing slug', 400, env, request);

    const accessToken = await getFirebaseAccessToken(env.FIREBASE_ADMIN_CLIENT_EMAIL, env.FIREBASE_ADMIN_PRIVATE_KEY);
    const org = await resolveOrgBySlugOrId(slug, accessToken, projectId);
    if (!org) return errorResp('Organization not found', 404, env, request);

    const uid = decoded.user_id || decoded.sub || '';
    if (!(await isOrgOrSuperAdmin(uid, org, accessToken, projectId))) {
      return errorResp('Forbidden', 403, env, request);
    }

    const plan = (org.subscriptionPlan as string) || 'starter';
    const months = (org.subscriptionMonths as number) || 1;
    const startDate = org.subscriptionStartDate as string | undefined;
    const endDate = org.subscriptionEndDate as string | undefined;

    const pricing = calculateSubscriptionPrice(plan, months);
    const memberCount = await getActiveMemberCount(org.id, accessToken, projectId);
    const maxMembers = SUBSCRIPTION_PLANS[plan]?.maxMembers ?? 500;

    return jsonResp({
      plan,
      months,
      startDate,
      endDate,
      pricing,
      memberCount,
      maxMembers: Number.isFinite(maxMembers) ? maxMembers : null,
    }, 200, env, request);
  } catch (err) {
    console.error(`[${cid}] get-info error`, err);
    return errorResp(`Failed to get subscription info: ${err instanceof Error ? err.message : String(err)}`, 500, env, request);
  }
}

// ─── CALCULATE PRICE ───────────────────────────────────────────────────────────
async function handleCalculatePrice(request: Request, env: Env): Promise<Response> {
  const cid = generateCorrelationId('cp');
  try {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) return errorResp('Unauthorized', 401, env, request);
    const decoded = await verifyFirebaseToken(authHeader.slice(7), getProjectId(env));
    if (!decoded) return errorResp('Invalid token', 401, env, request);

    const body = await request.json();
    const { plan, months } = body as { plan: string; months: number };

    if (!plan || !SUBSCRIPTION_PLANS[plan]) {
      return errorResp('Invalid plan', 400, env, request);
    }

    const parsedMonths = Math.round(Number(months) || 1);
    const clampedMonths = Math.max(1, Math.min(MAX_SUBSCRIPTION_MONTHS, parsedMonths));
    const pricing = calculateSubscriptionPrice(plan, clampedMonths);

    return jsonResp(pricing, 200, env, request);
  } catch (err) {
    console.error(`[${cid}] calculate-price error`, err);
    return errorResp(`Failed to calculate price: ${err instanceof Error ? err.message : String(err)}`, 500, env, request);
  }
}

// ─── CHANGE PLAN ───────────────────────────────────────────────────────────────
async function handleChangePlan(request: Request, env: Env): Promise<Response> {
  const cid = generateCorrelationId('sc');
  try {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) return errorResp('Unauthorized', 401, env, request);
    const token = authHeader.slice(7);
    const projectId = getProjectId(env);
    const decoded = await verifyFirebaseToken(token, projectId);
    if (!decoded) return errorResp('Invalid token', 401, env, request);

    const body = await request.json();
    const { slug, plan, months } = body as { slug: string; plan: string; months?: number };

    if (!slug || !plan) return errorResp('Missing required fields', 400, env, request);
    if (!SUBSCRIPTION_PLANS[plan]) return errorResp('Invalid plan', 400, env, request);

    const userId = decoded.user_id || decoded.sub || '';
    const accessToken = await getFirebaseAccessToken(env.FIREBASE_ADMIN_CLIENT_EMAIL, env.FIREBASE_ADMIN_PRIVATE_KEY);

    const org = await resolveOrgBySlugOrId(slug, accessToken, projectId);
    if (!org) return errorResp('Organization not found', 404, env, request);

    if (!(await isOrgOrSuperAdmin(userId, org, accessToken, projectId))) {
      return errorResp('Forbidden', 403, env, request);
    }

    const orgId = org.id;
    const orgSlug = (org.slug as string) || slug;
    const targetPlan = plan;
    const parsedMonths = Math.round(Number(months) || 1);
    const subscriptionMonths = Math.max(1, Math.min(MAX_SUBSCRIPTION_MONTHS, parsedMonths));

    if (targetPlan === 'starter') {
      const activeMembers = await getActiveMemberCount(orgId, accessToken, projectId);
      const starterLimit = SUBSCRIPTION_PLANS.starter.maxMembers;
      if (activeMembers > starterLimit) {
        return errorResp(
          `Cannot downgrade to Starter: your organization has ${activeMembers} active members (limit is ${starterLimit}).`,
          400,
          env,
          request
        );
      }

      await firestoreUpdate('organizations', orgId, {
        subscriptionPlan: 'starter',
        subscriptionMonths: 1,
        subscriptionStartDate: null,
        subscriptionEndDate: null,
      }, accessToken, projectId);

      return jsonResp({
        success: true,
        requiresPayment: false,
        plan: 'starter',
        months: 1,
      }, 200, env, request);
    }

    const pricing = calculateSubscriptionPrice(targetPlan, subscriptionMonths);

    const orderId = generateOrderId();
    await firestoreCreate('transactions', {
      orgId,
      userId,
      amount: pricing.total,
      platformFee: 0,
      orgReceives: pricing.total,
      currency: 'USD',
      type: 'subscription',
      targetPlan,
      targetBillingCycle: 'monthly',
      subscriptionMonths,
      referenceId: orderId,
      depositId: orderId,
      status: 'pending',
      paymentMethod: 'pesapal_card',
      createdAt: new Date().toISOString(),
    }, accessToken, projectId);

    console.log(`[${cid}] Created subscription transaction: orderId=${orderId}, orgId=${orgId}, plan=${targetPlan}, months=${subscriptionMonths}, total=${pricing.total}`);

    const appUrl = env.APP_URL || 'https://quorum-org-app.vercel.app';
    const returnUrl = `${appUrl}/org/${orgSlug}/subscription/return/${orderId}`;

    const paymentRes = await fetch(`${env.QUORUM_PAYMENTS_URL}/initiate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': env.API_KEY,
      },
      body: JSON.stringify({
        depositId: orderId,
        amount: pricing.total,
        returnUrl,
        reason: `Subscription: ${SUBSCRIPTION_PLANS[targetPlan].label} plan (${subscriptionMonths} month${subscriptionMonths > 1 ? 's' : ''})`,
        email: org.contactEmail || decoded.email || 'admin@quorum.org',
        name: (org.name as string) || 'Organization',
        slug: orgSlug,
        orgName: (org.name as string) || orgSlug,
      }),
    });

    if (!paymentRes.ok) {
      const errBody = await paymentRes.text();
      console.error(`[${cid}] Payment initiation failed: ${paymentRes.status} ${errBody.slice(0, 200)}`);
      return errorResp(`Payment initiation failed: ${paymentRes.status}`, 500, env, request);
    }

    const paymentData = (await paymentRes.json()) as { redirectUrl: string; orderTrackingId: string };

    return jsonResp({
      success: true,
      requiresPayment: true,
      orderId,
      amount: pricing.total,
      plan: targetPlan,
      months: subscriptionMonths,
      pricing,
      redirectUrl: paymentData.redirectUrl,
    }, 200, env, request);
  } catch (err) {
    console.error(`[${cid}] change-plan error`, err);
    return errorResp(`Failed to change plan: ${err instanceof Error ? err.message : String(err)}`, 500, env, request);
  }
}

// ─── FINALIZE ──────────────────────────────────────────────────────────────────
async function handleFinalize(request: Request, env: Env): Promise<Response> {
  const cid = generateCorrelationId('sf');
  try {
    if (!verifyApiKey(request, env)) return errorResp('Unauthorized', 401, env, request);

    const body = await request.json();
    const { orgId, targetPlan, subscriptionMonths } = body as {
      orgId: string;
      targetPlan: string;
      subscriptionMonths?: number;
    };

    if (!orgId || !targetPlan || !SUBSCRIPTION_PLANS[targetPlan]) {
      return errorResp('Missing or invalid required fields', 400, env, request);
    }

    const accessToken = await getFirebaseAccessToken(env.FIREBASE_ADMIN_CLIENT_EMAIL, env.FIREBASE_ADMIN_PRIVATE_KEY);
    const projectId = getProjectId(env);

    const months = Math.max(1, Math.min(MAX_SUBSCRIPTION_MONTHS, Math.round(Number(subscriptionMonths) || 1)));
    const startDate = new Date().toISOString();
    const endDate = getSubscriptionEndDate(months);

    await firestoreUpdate('organizations', orgId, {
      subscriptionPlan: targetPlan,
      subscriptionMonths: months,
      subscriptionStartDate: startDate,
      subscriptionEndDate: endDate,
    }, accessToken, projectId);

    console.log(`[${cid}] Subscription finalized: orgId=${orgId}, plan=${targetPlan}, months=${months}, endDate=${endDate}`);

    await sendSubscriptionConfirmation(env, orgId, targetPlan, months, accessToken, projectId);

    return jsonResp({ success: true, plan: targetPlan, months, endDate }, 200, env, request);
  } catch (err) {
    console.error(`[${cid}] finalize error`, err);
    return errorResp(`Failed to finalize subscription: ${err instanceof Error ? err.message : String(err)}`, 500, env, request);
  }
}

// ─── HANDLE FAILURE ────────────────────────────────────────────────────────────
async function handleFailure(request: Request, env: Env): Promise<Response> {
  const cid = generateCorrelationId('sf');
  try {
    if (!verifyApiKey(request, env)) return errorResp('Unauthorized', 401, env, request);

    const body = await request.json();
    const { orgId, reason } = body as {
      orgId: string;
      reason?: string;
    };

    console.log(`[${cid}] Subscription payment failed: orgId=${orgId}, reason=${reason || 'none'}`);
    return jsonResp({ success: true }, 200, env, request);
  } catch (err) {
    console.error(`[${cid}] handle-failure error`, err);
    return errorResp(`Failed to handle subscription failure: ${err instanceof Error ? err.message : String(err)}`, 500, env, request);
  }
}

// ─── RENEWAL REMINDER ─────────────────────────────────────────────────────────
async function handleRenewalReminder(request: Request, env: Env): Promise<Response> {
  const cid = generateCorrelationId('rr');
  try {
    const accessToken = await getFirebaseAccessToken(env.FIREBASE_ADMIN_CLIENT_EMAIL, env.FIREBASE_ADMIN_PRIVATE_KEY);
    const projectId = getProjectId(env);

    const today = new Date().toISOString().slice(0, 10);
    const now = Date.now();
    const threeDaysFromNow = now + 3 * 24 * 60 * 60 * 1000;
    const results = { checked: 0, remindersSent: 0, skippedDuplicates: 0, errors: 0 };

    const [orgs, enterpriseOrgs] = await Promise.all([
      firestoreQuery('organizations', 'subscriptionPlan', 'growth', accessToken, projectId),
      firestoreQuery('organizations', 'subscriptionPlan', 'enterprise', accessToken, projectId),
    ]);
    const allPaidOrgs = [...orgs, ...enterpriseOrgs];
    const userCache = new Map<string, Record<string, unknown> | null>();

    for (const org of allPaidOrgs) {
      results.checked++;
      try {
        if (org.lastSubReminderDate === today) {
          results.skippedDuplicates++;
          continue;
        }

        const endDate = org.subscriptionEndDate as string | undefined;
        if (!endDate) continue;

        const endDateTime = new Date(endDate).getTime();
        if (!Number.isFinite(endDateTime) || endDateTime > threeDaysFromNow || endDateTime <= now) continue;

        const orgId = org.id;
        const slug = (org.slug as string) || orgId;
        const orgName = (org.name as string) || 'Organization';
        const plan = (org.subscriptionPlan as string) || 'starter';
        const planLabel = SUBSCRIPTION_PLANS[plan]?.label || plan;

        const adminIds = (org.adminIds as string[]) || [];
        let orgSent = 0;

        for (const uid of adminIds) {
          if (!userCache.has(uid)) {
            userCache.set(uid, await firestoreGet('users', uid, accessToken, projectId));
          }
          const user = userCache.get(uid);
          if (!user?.email) continue;

          await sendReminderEmail(env, user.email as string, {
            orgName,
            planLabel,
            endDate: new Date(endDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
            renewUrl: `${env.APP_URL || 'https://quorum-org-app.vercel.app'}/org/${slug}/subscription`,
          });
          results.remindersSent++;
          orgSent++;
        }

        if (orgSent > 0) {
          await firestoreUpdate('organizations', orgId, { lastSubReminderDate: today }, accessToken, projectId);
        }
      } catch (err) {
        console.error(`[${cid}] reminder error for org ${org.id}`, err);
        results.errors++;
      }
    }

    console.log(`[${cid}] renewal-reminder done:`, JSON.stringify(results));
    return jsonResp(results, 200, env, request);
  } catch (err) {
    console.error(`[${cid}] renewal-reminder error`, err);
    return errorResp('Renewal reminder failed', 500, env, request);
  }
}

// ─── EXPIRY ────────────────────────────────────────────────────────────────────
async function handleExpiry(request: Request, env: Env): Promise<Response> {
  const cid = generateCorrelationId('se');
  try {
    const accessToken = await getFirebaseAccessToken(env.FIREBASE_ADMIN_CLIENT_EMAIL, env.FIREBASE_ADMIN_PRIVATE_KEY);
    const projectId = getProjectId(env);

    const now = Date.now();
    const results = { checked: 0, expired: 0, errors: 0 };

    const [orgs, enterpriseOrgs] = await Promise.all([
      firestoreQuery('organizations', 'subscriptionPlan', 'growth', accessToken, projectId),
      firestoreQuery('organizations', 'subscriptionPlan', 'enterprise', accessToken, projectId),
    ]);
    const allPaidOrgs = [...orgs, ...enterpriseOrgs];
    const userCache = new Map<string, Record<string, unknown> | null>();

    for (const org of allPaidOrgs) {
      results.checked++;
      try {
        const endDate = org.subscriptionEndDate as string | undefined;
        if (!endDate) continue;

        const endDateTime = new Date(endDate).getTime();
        if (!Number.isFinite(endDateTime) || endDateTime > now) continue;

        const orgId = org.id;
        const slug = (org.slug as string) || orgId;
        const orgName = (org.name as string) || 'Organization';

        // Always update using orgId (not slug!)
        await firestoreUpdate('organizations', orgId, {
          subscriptionPlan: 'starter',
          subscriptionMonths: 1,
          subscriptionStartDate: null,
          subscriptionEndDate: null,
        }, accessToken, projectId);

        results.expired++;

        const adminIds = (org.adminIds as string[]) || [];
        for (const uid of adminIds) {
          if (!userCache.has(uid)) {
            userCache.set(uid, await firestoreGet('users', uid, accessToken, projectId));
          }
          const user = userCache.get(uid);
          if (!user?.email) continue;

          await sendExpiryEmail(env, user.email as string, {
            orgName,
            endDate: new Date(endDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
            renewUrl: `${env.APP_URL || 'https://quorum-org-app.vercel.app'}/org/${slug}/subscription`,
          });
        }
      } catch (err) {
        console.error(`[${cid}] expiry error for org ${org.id}`, err);
        results.errors++;
      }
    }

    console.log(`[${cid}] expiry done:`, JSON.stringify(results));
    return jsonResp(results, 200, env, request);
  } catch (err) {
    console.error(`[${cid}] expiry error`, err);
    return errorResp('Subscription expiry failed', 500, env, request);
  }
}

// ─── Email Helpers ─────────────────────────────────────────────────────────────
async function sendEmail(env: Env, to: string, subject: string, html: string): Promise<void> {
  if (!env.QUORUM_COMM_URL || !env.API_KEY) {
    console.warn(`[EMAIL] quorum-comm not configured. Would send to ${to}: ${subject}`);
    return;
  }

  const res = await fetch(`${env.QUORUM_COMM_URL}/send`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': env.API_KEY,
    },
    body: JSON.stringify({ to, subject, html }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    console.error(`[EMAIL] quorum-comm returned ${res.status}: ${errBody.slice(0, 200)}`);
  }
}

async function sendSubscriptionConfirmation(
  env: Env,
  orgId: string,
  plan: string,
  months: number,
  accessToken: string,
  projectId: string
): Promise<void> {
  const org = await firestoreGet('organizations', orgId, accessToken, projectId);
  if (!org) return;

  const adminIds = (org.adminIds as string[]) || [];
  const rawOrgName = (org.name as string) || 'Organization';
  const orgName = escapeHtml(rawOrgName);
  const planLabel = escapeHtml(SUBSCRIPTION_PLANS[plan]?.label || plan);
  const endDate = org.subscriptionEndDate as string | undefined;
  const pricing = calculateSubscriptionPrice(plan, months);

  const formattedEndDate = endDate
    ? escapeHtml(new Date(endDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }))
    : 'N/A';

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;padding:24px">
      <div style="background:#FF0000;color:#fff;padding:16px 24px;border-radius:8px 8px 0 0">
        <h1 style="margin:0;font-size:18px;font-weight:600">Subscription Confirmed</h1>
      </div>
      <div style="background:#fff;padding:24px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px">
        <p style="color:#333;margin:0 0 16px">Your subscription for <strong>${orgName}</strong> has been confirmed.</p>
        <table style="width:100%;background:#f9fafb;border-radius:8px;padding:16px;margin:0 0 16px">
          <tr><td style="padding:8px;color:#666">Plan</td><td style="padding:8px;text-align:right;font-weight:600">${planLabel}</td></tr>
          <tr><td style="padding:8px;color:#666">Duration</td><td style="padding:8px;text-align:right">${months} month${months > 1 ? 's' : ''}</td></tr>
          <tr><td style="padding:8px;color:#666">Total Paid</td><td style="padding:8px;text-align:right;font-weight:600">$${pricing.total.toFixed(2)}</td></tr>
          ${pricing.hasDiscount ? `<tr><td style="padding:8px;color:#666">Discount</td><td style="padding:8px;text-align:right;color:#16a34a">-$${pricing.discountAmount.toFixed(2)} (10%)</td></tr>` : ''}
          <tr><td style="padding:8px;color:#666">Valid Until</td><td style="padding:8px;text-align:right;font-weight:600">${formattedEndDate}</td></tr>
        </table>
        <p style="color:#666;font-size:14px;margin:0">You can manage your plan and renewal settings anytime from your dashboard.</p>
      </div>
      <p style="text-align:center;color:#9ca3af;font-size:12px;margin-top:16px">Powered by Quorum</p>
    </div>
  `;

  const users = await Promise.all(adminIds.map((uid) => firestoreGet('users', uid, accessToken, projectId)));
  await Promise.allSettled(
    users
      .filter((u): u is Record<string, unknown> & { id: string; email: string } => typeof u?.email === 'string' && u.email.length > 0)
      .map((u) => sendEmail(env, u.email, `Subscription Confirmed — ${rawOrgName}`, html))
  );
}

async function sendReminderEmail(
  env: Env,
  to: string,
  params: { orgName: string; planLabel: string; endDate: string; renewUrl: string }
): Promise<void> {
  const orgName = escapeHtml(params.orgName);
  const planLabel = escapeHtml(params.planLabel);
  const endDate = escapeHtml(params.endDate);
  const renewUrl = sanitizeHttpUrl(params.renewUrl);

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;padding:24px">
      <div style="background:#FF0000;color:#fff;padding:16px 24px;border-radius:8px 8px 0 0">
        <h1 style="margin:0;font-size:18px;font-weight:600">Subscription Renewal Reminder</h1>
      </div>
      <div style="background:#fff;padding:24px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px">
        <p style="color:#333;margin:0 0 16px">Your <strong>${planLabel}</strong> subscription for <strong>${orgName}</strong> expires on <strong>${endDate}</strong>.</p>
        <p style="color:#666;margin:0 0 16px">To avoid interruption, please renew your subscription before the expiry date.</p>
        <a href="${renewUrl}" style="display:inline-block;background:#FF0000;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600">Renew Now</a>
      </div>
      <p style="text-align:center;color:#9ca3af;font-size:12px;margin-top:16px">Powered by Quorum</p>
    </div>
  `;
  await sendEmail(env, to, `Subscription Expiring Soon — ${params.orgName}`, html);
}

async function sendExpiryEmail(
  env: Env,
  to: string,
  params: { orgName: string; endDate: string; renewUrl: string }
): Promise<void> {
  const orgName = escapeHtml(params.orgName);
  const endDate = escapeHtml(params.endDate);
  const renewUrl = sanitizeHttpUrl(params.renewUrl);

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;padding:24px">
      <div style="background:#FF0000;color:#fff;padding:16px 24px;border-radius:8px 8px 0 0">
        <h1 style="margin:0;font-size:18px;font-weight:600">Subscription Expired</h1>
      </div>
      <div style="background:#fff;padding:24px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px">
        <p style="color:#333;margin:0 0 16px">Your subscription for <strong>${orgName}</strong> expired on <strong>${endDate}</strong>.</p>
        <p style="color:#666;margin:0 0 16px">Your organization has been downgraded to the Starter plan. You can resubscribe at any time.</p>
        <a href="${renewUrl}" style="display:inline-block;background:#FF0000;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600">Resubscribe</a>
      </div>
      <p style="text-align:center;color:#9ca3af;font-size:12px;margin-top:16px">Powered by Quorum</p>
    </div>
  `;
  await sendEmail(env, to, `Subscription Expired — ${params.orgName}`, html);
}

function generateOrderId(): string {
  return crypto.randomUUID();
}
