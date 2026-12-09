import {
  Env,
  generateCorrelationId,
  getCorsOrigin,
  getProjectId,
  isAllowedReturnUrl,
  jsonResp,
  errorResp,
  getFirebaseAccessToken,
  firestoreGet,
  firestoreQuery,
  firestoreCreate,
  firestoreSet,
  firestoreUpdate,
  firestoreArrayUnion,
  firestoreIncrementField,
} from './helpers';
import { getBearerToken, verifyFirebaseToken } from './firebase-auth';
import { initiatePayment as pesapalInitiate, verifyTransaction as pesapalVerify } from './pesapal';

const PLAN_LIMITS: Record<string, { maxMembers: number; platformFeeRate: number }> = {
  starter: { maxMembers: 500, platformFeeRate: 0.1 },
  growth: { maxMembers: 1000, platformFeeRate: 0.05 },
  enterprise: { maxMembers: Infinity, platformFeeRate: 0.05 },
};

const RECONCILE_FETCH_LIMIT = 100;
const RECONCILE_CHECK_CAP = 40;
const PENDING_EXPIRY_MS = 48 * 60 * 60 * 1000;

function roundCents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function calculateFeeServer(amount: number, feePayer: 'org' | 'donor', plan: string) {
  const safeAmount = Math.max(0, roundCents(amount));
  const feeRate = PLAN_LIMITS[plan]?.platformFeeRate ?? 0.1;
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
      return jsonResp({ status: 'ok', worker: 'quorum-payments' }, 200, env, request);
    }
    if (method === 'POST' && path === '/initiate') {
      return handleInitiate(request, env);
    }
    if (method === 'POST' && path === '/webhook') {
      return handleWebhook(request, env);
    }
    if (method === 'POST' && path === '/finalize') {
      return handleFinalize(request, env);
    }
    if ((method === 'GET' || method === 'POST') && path === '/reconcile') {
      return handleReconcile(request, env);
    }

    return errorResp('Not found', 404, env, request);
  },
};

export default worker;

function verifyApiKey(request: Request, env: Env): boolean {
  const apiKey = request.headers.get('X-API-Key');
  return !!env.API_KEY && apiKey === env.API_KEY;
}

async function handleInitiate(request: Request, env: Env): Promise<Response> {
  const cid = generateCorrelationId('qi');
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const isInternalWorkerCall = verifyApiKey(request, env);

    // 1. Worker-to-worker subscription initiation (trusted internal caller with X-API-Key)
    if (isInternalWorkerCall && typeof body.depositId === 'string' && !body.type) {
      return handleInternalWorkerInitiate(body, request, env, cid);
    }

    const checkoutType = body.type;
    if (checkoutType !== 'donation' && checkoutType !== 'membership') {
      return errorResp('Invalid checkout type', 400, env, request);
    }

    const orgId = typeof body.orgId === 'string' ? body.orgId.trim() : '';
    const returnUrl = typeof body.returnUrl === 'string' ? body.returnUrl.trim() : '';
    if (!orgId) {
      return errorResp('Missing orgId', 400, env, request);
    }

    const projectId = getProjectId(env);
    const accessToken = await getFirebaseAccessToken(env.FIREBASE_ADMIN_CLIENT_EMAIL, env.FIREBASE_ADMIN_PRIVATE_KEY);
    const org = await firestoreGet('organizations', orgId, accessToken, projectId);
    if (!org) {
      return errorResp('Organization not found', 404, env, request);
    }

    const orgPlan = (org.subscriptionPlan as string) || 'starter';
    const orgName = (org.name as string) || 'Organization';
    const bearer = getBearerToken(request);
    const decodedUser = bearer ? await verifyFirebaseToken(bearer, projectId) : null;

    if (checkoutType === 'membership') {
      if (!decodedUser) {
        return errorResp('Sign in is required to join an organization', 401, env, request);
      }

      const tierId = typeof body.tierId === 'string' ? body.tierId.trim() : '';
      if (!tierId) {
        return errorResp('Missing tierId', 400, env, request);
      }

      const tier = await firestoreGet(`organizations/${orgId}/tiers`, tierId, accessToken, projectId);
      if (!tier || tier.isActive === false) {
        return errorResp('Membership tier not found or inactive', 404, env, request);
      }

      // Check plan member capacity server-side
      const planInfo = PLAN_LIMITS[orgPlan] ?? PLAN_LIMITS.starter;
      if (Number.isFinite(planInfo.maxMembers)) {
        const [activeMembers, pendingMembers] = await Promise.all([
          firestoreQuery('members', 'status', 'active', accessToken, projectId, `organizations/${orgId}`),
          firestoreQuery('members', 'status', 'pending', accessToken, projectId, `organizations/${orgId}`),
        ]);
        const occupied = new Set([...activeMembers.map((m) => m.id), ...pendingMembers.map((m) => m.id)]);
        if (!occupied.has(decodedUser.uid) && occupied.size >= planInfo.maxMembers) {
          return errorResp(
            `This organization has reached its plan limit of ${planInfo.maxMembers} members.`,
            400,
            env,
            request
          );
        }
      }

      const rawPrice = Number(tier.price) || 0;
      const feePayer = tier.platformFeePayer === 'donor' ? 'donor' : 'org';
      const fees = calculateFeeServer(rawPrice, feePayer, orgPlan);
      const isFreeTier = fees.totalToPay <= 0;

      if (!isFreeTier && (!returnUrl || !isAllowedReturnUrl(returnUrl, request, env))) {
        return errorResp('Invalid returnUrl', 400, env, request);
      }

      const depositId = crypto.randomUUID();
      const now = new Date();
      const billingCycle = (tier.billingCycle as string) || 'one_time';
      const renewsAt =
        billingCycle === 'monthly'
          ? new Date(now.getTime() + 30 * 24 * 3600 * 1000)
          : billingCycle === 'annual'
            ? new Date(now.getTime() + 365 * 24 * 3600 * 1000)
            : null;
      const initialStatus = isFreeTier ? 'active' : 'pending';

      const userProfile = await firestoreGet('users', decodedUser.uid, accessToken, projectId);
      const memberDisplayName =
        (typeof body.displayName === 'string' && body.displayName.trim()) ||
        (userProfile?.displayName as string | undefined) ||
        'Member';
      const memberPhoto = (userProfile?.photoURL as string | null | undefined) ?? null;

      const membershipId = await firestoreCreate(
        'memberships',
        {
          orgId,
          userId: decodedUser.uid,
          tierId,
          tierName: (tier.name as string) || 'Membership',
          amount: fees.totalToPay,
          depositId,
          status: initialStatus,
          startDate: now,
          renewsAt,
          autoRenew: !isFreeTier && billingCycle !== 'one_time',
          createdAt: now,
        },
        accessToken,
        projectId
      );

      const existingMember = await firestoreGet(
        `organizations/${orgId}/members`,
        decodedUser.uid,
        accessToken,
        projectId
      );
      const keepActiveDuringPendingCheckout =
        !isFreeTier && existingMember?.status === 'active';

      if (!keepActiveDuringPendingCheckout) {
        await firestoreSet(
          `organizations/${orgId}/members`,
          decodedUser.uid,
          {
            userId: decodedUser.uid,
            membershipId,
            tierId,
            status: initialStatus,
            depositId,
            joinedAt: now,
            displayName: memberDisplayName,
            photoURL: memberPhoto,
          },
          accessToken,
          projectId
        );
      }

      await firestoreArrayUnion('organizations', orgId, 'memberIds', [decodedUser.uid], accessToken, projectId);

      if (isFreeTier) {
        return jsonResp({ freeActivated: true, depositId }, 200, env, request);
      }

      const notificationId = env.PESAPAL_IPN_URL_ID;
      if (!notificationId) {
        return errorResp('PESAPAL_IPN_URL_ID not configured', 500, env, request);
      }

      const callbackUrl = returnUrl.replace('__DEPOSIT_ID__', encodeURIComponent(depositId));
      const pesapalResult = await pesapalInitiate(
        env.PESAPAL_BASE_URL,
        env.PESAPAL_CONSUMER_KEY,
        env.PESAPAL_CONSUMER_SECRET,
        {
          id: depositId,
          amount: fees.totalToPay,
          currency: 'USD',
          description: `Membership ${(tier.name as string) || ''} for ${orgName}`.trim(),
          callbackUrl,
          notificationId,
          billingAddress: {
            email_address: (userProfile?.email as string) || decodedUser.email || 'support@quorum.org',
            first_name: memberDisplayName.split(' ')[0] || 'Member',
            last_name: memberDisplayName.split(' ').slice(1).join(' ') || '',
          },
        }
      );

      await firestoreCreate(
        'transactions',
        {
          orgId,
          userId: decodedUser.uid,
          amount: fees.totalToPay,
          platformFee: fees.platformFee,
          orgReceives: fees.orgReceives,
          currency: 'USD',
          type: 'membership',
          referenceId: depositId,
          depositId,
          orderTrackingId: pesapalResult.order_tracking_id,
          status: 'pending',
          paymentMethod: 'pesapal_card',
          createdAt: now,
        },
        accessToken,
        projectId
      );

      console.log(`[${cid}] Initiated server-validated membership checkout depositId=${depositId}`);
      return jsonResp(
        {
          depositId,
          redirectUrl: pesapalResult.redirect_url,
          orderTrackingId: pesapalResult.order_tracking_id,
        },
        200,
        env,
        request
      );
    }

    // Donation checkout
    const rawAmount = Number(body.amount);
    if (!Number.isFinite(rawAmount) || rawAmount < 1 || rawAmount > 1000000) {
      return errorResp('Donation amount must be between 1 and 1,000,000 USD', 400, env, request);
    }

    if (!returnUrl || !isAllowedReturnUrl(returnUrl, request, env)) {
      return errorResp('Invalid returnUrl', 400, env, request);
    }

    const campaignId = typeof body.campaignId === 'string' && body.campaignId.trim() ? body.campaignId.trim() : null;
    const campaign = campaignId
      ? await firestoreGet(`organizations/${orgId}/campaigns`, campaignId, accessToken, projectId)
      : null;
    if (campaignId && !campaign) {
      return errorResp('Campaign not found', 404, env, request);
    }

    const intendedAmount = roundCents(rawAmount);
    const feePayer = campaign?.platformFeePayer === 'donor' ? 'donor' : 'org';
    const fees = calculateFeeServer(intendedAmount, feePayer, orgPlan);

    const frequency =
      body.frequency === 'monthly' || body.frequency === 'annual' ? body.frequency : 'one_time';
    const donorName =
      typeof body.donorName === 'string' && body.donorName.trim()
        ? body.donorName.trim().slice(0, 120)
        : 'Anonymous';
    const donorEmail =
      typeof body.donorEmail === 'string' && body.donorEmail.trim()
        ? body.donorEmail.trim().slice(0, 200)
        : null;
    const donorMessage =
      typeof body.message === 'string' && body.message.trim()
        ? body.message.trim().slice(0, 500)
        : null;

    const notificationId = env.PESAPAL_IPN_URL_ID;
    if (!notificationId) {
      return errorResp('PESAPAL_IPN_URL_ID not configured', 500, env, request);
    }

    const depositId = crypto.randomUUID();
    const now = new Date();
    const nextBillingDate =
      frequency === 'monthly'
        ? new Date(now.getTime() + 30 * 86400 * 1000)
        : frequency === 'annual'
          ? new Date(now.getTime() + 365 * 86400 * 1000)
          : null;

    const callbackUrl = returnUrl.replace('__DEPOSIT_ID__', encodeURIComponent(depositId));
    const pesapalResult = await pesapalInitiate(
      env.PESAPAL_BASE_URL,
      env.PESAPAL_CONSUMER_KEY,
      env.PESAPAL_CONSUMER_SECRET,
      {
        id: depositId,
        amount: fees.totalToPay,
        currency: 'USD',
        description: `Donation to ${orgName}${campaign?.title ? ` for ${campaign.title as string}` : ''}`,
        callbackUrl,
        notificationId,
        billingAddress: {
          email_address: donorEmail || decodedUser?.email || 'support@quorum.org',
          first_name: donorName.split(' ')[0] || 'Supporter',
          last_name: donorName.split(' ').slice(1).join(' ') || '',
        },
      }
    );

    await firestoreCreate(
      'donations',
      {
        orgId,
        userId: decodedUser?.uid ?? null,
        donorName,
        donorEmail,
        message: donorMessage,
        campaignId,
        campaignName: (campaign?.title as string) || null,
        intendedAmount,
        amount: fees.totalToPay,
        platformFee: fees.platformFee,
        orgReceives: fees.orgReceives,
        frequency,
        status: 'pending',
        depositId,
        nextBillingDate,
        createdAt: now,
      },
      accessToken,
      projectId
    );

    await firestoreCreate(
      'transactions',
      {
        orgId,
        userId: decodedUser?.uid ?? null,
        amount: fees.totalToPay,
        platformFee: fees.platformFee,
        orgReceives: fees.orgReceives,
        currency: 'USD',
        type: 'donation',
        referenceId: depositId,
        depositId,
        orderTrackingId: pesapalResult.order_tracking_id,
        status: 'pending',
        paymentMethod: 'pesapal_card',
        createdAt: now,
      },
      accessToken,
      projectId
    );

    console.log(`[${cid}] Initiated server-validated donation checkout depositId=${depositId}`);
    return jsonResp(
      {
        depositId,
        redirectUrl: pesapalResult.redirect_url,
        orderTrackingId: pesapalResult.order_tracking_id,
      },
      200,
      env,
      request
    );
  } catch (err) {
    console.error(`[${cid}] initiate error`, err);
    return errorResp(err instanceof Error ? err.message : 'Payment initiation failed', 500, env, request);
  }
}

async function handleInternalWorkerInitiate(
  body: Record<string, unknown>,
  request: Request,
  env: Env,
  cid: string
): Promise<Response> {
  const { depositId, amount, returnUrl, reason, email, name, orgName } = body as {
    depositId: string;
    amount: number;
    returnUrl: string;
    reason?: string;
    email?: string;
    name?: string;
    orgName?: string;
  };

  if (
    !depositId ||
    typeof amount !== 'number' ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !returnUrl ||
    !isAllowedReturnUrl(returnUrl, request, env)
  ) {
    return errorResp('Missing or invalid fields: depositId, positive amount, valid returnUrl', 400, env, request);
  }

  const notificationId = env.PESAPAL_IPN_URL_ID;
  if (!notificationId) {
    return errorResp('PESAPAL_IPN_URL_ID not configured', 500, env, request);
  }

  const result = await pesapalInitiate(env.PESAPAL_BASE_URL, env.PESAPAL_CONSUMER_KEY, env.PESAPAL_CONSUMER_SECRET, {
    id: depositId,
    amount: roundCents(amount),
    currency: 'USD',
    description: reason || `Payment to ${orgName || 'Quorum'}`,
    callbackUrl: returnUrl,
    notificationId,
    billingAddress: {
      email_address: email || 'support@quorum.org',
      first_name: name?.split(' ')[0] || 'Supporter',
      last_name: name?.split(' ').slice(1).join(' ') || '',
    },
  });

  const accessToken = await getFirebaseAccessToken(env.FIREBASE_ADMIN_CLIENT_EMAIL, env.FIREBASE_ADMIN_PRIVATE_KEY);
  const projectId = getProjectId(env);

  const matchingTxs = await firestoreQuery('transactions', 'depositId', depositId, accessToken, projectId);
  if (matchingTxs.length > 0) {
    await Promise.all(
      matchingTxs.map((tx) =>
        firestoreUpdate('transactions', tx.id, { orderTrackingId: result.order_tracking_id }, accessToken, projectId)
      )
    );
  } else {
    const directTx = await firestoreGet('transactions', depositId, accessToken, projectId);
    if (directTx) {
      await firestoreUpdate('transactions', depositId, { orderTrackingId: result.order_tracking_id }, accessToken, projectId);
    }
  }

  console.log(`[${cid}] stored orderTrackingId=${result.order_tracking_id} for depositId=${depositId}`);
  return jsonResp({ redirectUrl: result.redirect_url, orderTrackingId: result.order_tracking_id }, 200, env, request);
}

async function handleWebhook(request: Request, env: Env): Promise<Response> {
  const cid = generateCorrelationId('wh');
  try {
    const body = await request.json();
    const { OrderTrackingId, OrderMerchantReference, OrderNotificationType } = body as {
      OrderTrackingId: string;
      OrderMerchantReference: string;
      OrderNotificationType: string;
    };

    if (!OrderTrackingId || !OrderMerchantReference) {
      return errorResp('Missing OrderTrackingId or OrderMerchantReference', 400, env, request);
    }

    if (OrderNotificationType !== 'IPNCHANGE') {
      return jsonResp({ status: 'ignored', message: `Notification type ${OrderNotificationType} not processed` }, 200, env, request);
    }

    const tx = await pesapalVerify(env.PESAPAL_BASE_URL, env.PESAPAL_CONSUMER_KEY, env.PESAPAL_CONSUMER_SECRET, OrderTrackingId);

    const accessToken = await getFirebaseAccessToken(env.FIREBASE_ADMIN_CLIENT_EMAIL, env.FIREBASE_ADMIN_PRIVATE_KEY);
    const projectId = getProjectId(env);

    if (tx.status_code === 1) {
      await processCompleted(OrderMerchantReference, env, accessToken, projectId, cid);
      return jsonResp({ orderNotificationType: 'IPNCHANGE', orderTrackingId: OrderTrackingId, orderMerchantReference: OrderMerchantReference, status: 200 }, 200, env, request);
    }

    if (tx.status_code === 2) {
      await processFailed(OrderMerchantReference, tx.description || 'Payment failed', env, accessToken, projectId, cid);
      return jsonResp({ orderNotificationType: 'IPNCHANGE', orderTrackingId: OrderTrackingId, orderMerchantReference: OrderMerchantReference, status: 200 }, 200, env, request);
    }

    return jsonResp({ orderNotificationType: 'IPNCHANGE', orderTrackingId: OrderTrackingId, orderMerchantReference: OrderMerchantReference, status: 200 }, 200, env, request);
  } catch (err) {
    console.error(`[${cid}] webhook error`, err);
    return errorResp('Webhook processing failed', 500, env, request);
  }
}

async function handleFinalize(request: Request, env: Env): Promise<Response> {
  const cid = generateCorrelationId('pf');
  try {
    const body = await request.json();
    const { depositId } = body as { depositId?: string };

    if (!depositId || typeof depositId !== 'string' || depositId.length > 128) {
      return errorResp('Missing or invalid depositId', 400, env, request);
    }

    const accessToken = await getFirebaseAccessToken(env.FIREBASE_ADMIN_CLIENT_EMAIL, env.FIREBASE_ADMIN_PRIVATE_KEY);
    const projectId = getProjectId(env);

    const txs = await firestoreQuery('transactions', 'depositId', depositId, accessToken, projectId, undefined, 1);
    if (!txs.length) return jsonResp({ status: 'not_found' }, 200, env, request);

    const tx = txs[0];
    if (tx.status === 'completed') return jsonResp({ status: 'completed' }, 200, env, request);
    if (tx.status === 'failed') return jsonResp({ status: 'failed', failureReason: tx.failureReason || 'Payment was declined.' }, 200, env, request);

    const trackingId = tx.orderTrackingId as string | undefined;
    if (!trackingId) return jsonResp({ status: 'processing', message: 'Payment is still being processed.' }, 200, env, request);

    const pesapalTx = await pesapalVerify(env.PESAPAL_BASE_URL, env.PESAPAL_CONSUMER_KEY, env.PESAPAL_CONSUMER_SECRET, trackingId);

    if (pesapalTx.status_code === 1) {
      await processCompleted(depositId, env, accessToken, projectId, cid);
      return jsonResp({ status: 'completed' }, 200, env, request);
    }

    if (pesapalTx.status_code === 2) {
      await processFailed(depositId, pesapalTx.description || 'Payment failed', env, accessToken, projectId, cid);
      return jsonResp({ status: 'failed', failureReason: pesapalTx.description }, 200, env, request);
    }

    return jsonResp({ status: 'processing', message: 'Payment is still being processed.' }, 200, env, request);
  } catch (err) {
    console.error(`[${cid}] finalize error`, err);
    return jsonResp({ status: 'processing', message: 'Could not verify payment status yet.' }, 200, env, request);
  }
}

async function handleReconcile(request: Request, env: Env): Promise<Response> {
  const cid = generateCorrelationId('rec');
  try {
    const authHeader = request.headers.get('Authorization');
    if (!env.CRON_SECRET || authHeader !== `Bearer ${env.CRON_SECRET}`) {
      return errorResp('Unauthorized', 401, env, request);
    }

    const accessToken = await getFirebaseAccessToken(env.FIREBASE_ADMIN_CLIENT_EMAIL, env.FIREBASE_ADMIN_PRIVATE_KEY);
    const projectId = getProjectId(env);

    const pendingTxs = await firestoreQuery(
      'transactions',
      'status',
      'pending',
      accessToken,
      projectId,
      undefined,
      RECONCILE_FETCH_LIMIT
    );
    const results = { checked: 0, completed: 0, failed: 0, expired: 0, skipped: 0, errors: 0 };
    const nowMs = Date.now();

    for (const tx of pendingTxs) {
      const depositId = tx.depositId as string | undefined;
      const trackingId = tx.orderTrackingId as string | undefined;

      const createdAtMs = tx.createdAt ? new Date(tx.createdAt as string).getTime() : NaN;
      if (depositId && Number.isFinite(createdAtMs) && nowMs - createdAtMs > PENDING_EXPIRY_MS) {
        try {
          await processFailed(depositId, 'Payment session expired', env, accessToken, projectId, cid);
          results.expired++;
        } catch (err) {
          console.error(`[${cid}] failed to expire stale depositId=${depositId}`, err);
          results.errors++;
        }
        continue;
      }

      if (!depositId || !trackingId) {
        results.skipped++;
        continue;
      }

      if (results.checked >= RECONCILE_CHECK_CAP) {
        results.skipped++;
        continue;
      }

      try {
        const pesapalTx = await pesapalVerify(env.PESAPAL_BASE_URL, env.PESAPAL_CONSUMER_KEY, env.PESAPAL_CONSUMER_SECRET, trackingId);
        results.checked++;

        if (pesapalTx.status_code === 1) {
          await processCompleted(depositId, env, accessToken, projectId, cid);
          results.completed++;
        } else if (pesapalTx.status_code === 2) {
          await processFailed(depositId, pesapalTx.description || 'Payment failed', env, accessToken, projectId, cid);
          results.failed++;
        } else {
          results.skipped++;
        }
      } catch (err) {
        console.error(`[${cid}] reconcile failed for depositId=${depositId}`, err);
        results.errors++;
      }
    }

    return jsonResp(results, 200, env, request);
  } catch (err) {
    console.error(`[${cid}] reconcile error`, err);
    return errorResp('Reconciliation failed', 500, env, request);
  }
}

async function processCompleted(depositId: string, env: Env, accessToken: string, projectId: string, cid: string): Promise<void> {
  const txs = await firestoreQuery('transactions', 'depositId', depositId, accessToken, projectId);
  for (const tx of txs) {
    if (tx.status === 'completed' || tx.processedAt) {
      console.log(`[${cid}] skipping already-processed transaction ${tx.id} for depositId=${depositId}`);
      continue;
    }
    if (tx.status === 'failed') {
      console.log(`[${cid}] skipping failed transaction ${tx.id} for depositId=${depositId}`);
      continue;
    }
    await firestoreUpdate('transactions', tx.id, { status: 'completed', processedAt: new Date().toISOString() }, accessToken, projectId);

    if (tx.type === 'donation') {
      const donations = await firestoreQuery('donations', 'depositId', depositId, accessToken, projectId);
      for (const donation of donations) {
        if (donation.status === 'active') {
          console.log(`[${cid}] skipping already-active donation ${donation.id}`);
          continue;
        }
        await firestoreUpdate('donations', donation.id, { status: 'active' }, accessToken, projectId);

        const campaignId = donation.campaignId as string | undefined;
        const orgId = donation.orgId as string | undefined;
        const orgReceives = (tx.orgReceives as number) || (donation.orgReceives as number) || 0;
        if (campaignId && orgId && orgReceives > 0) {
          console.log(`[${cid}] incrementing campaign ${campaignId} raisedAmount by ${orgReceives}`);
          await firestoreIncrementField(`organizations/${orgId}/campaigns`, campaignId, 'raisedAmount', orgReceives, accessToken, projectId);
        }

        await sendEmailSafe(env, {
          to: donation.donorEmail as string,
          orgId: orgId as string,
          type: 'donation',
          amount: (donation.amount as number) || (tx.amount as number) || 0,
          name: donation.donorName as string | undefined,
          description: donation.campaignName as string | undefined,
          transactionId: donation.id as string,
          cid,
        });
      }
    }

    if (tx.type === 'membership') {
      const memberships = await firestoreQuery('memberships', 'depositId', depositId, accessToken, projectId);
      for (const membership of memberships) {
        if (membership.status === 'active') {
          console.log(`[${cid}] skipping already-active membership ${membership.id}`);
          continue;
        }
        await firestoreUpdate('memberships', membership.id, { status: 'active' }, accessToken, projectId);

        if (membership.orgId && membership.userId) {
          await firestoreUpdate(
            `organizations/${membership.orgId}/members`,
            membership.userId as string,
            {
              status: 'active',
              membershipId: membership.id,
              tierId: membership.tierId,
              depositId,
            },
            accessToken,
            projectId
          );
        }

        const [user, tier] = await Promise.all([
          membership.userId ? firestoreGet('users', membership.userId as string, accessToken, projectId) : Promise.resolve(null),
          membership.orgId && membership.tierId && !membership.tierName
            ? firestoreGet(`organizations/${membership.orgId}/tiers`, membership.tierId as string, accessToken, projectId)
            : Promise.resolve(null),
        ]);

        const resolvedAmount =
          (membership.amount as number | undefined) ||
          (tx.amount as number | undefined) ||
          (tier?.price as number | undefined) ||
          0;
        const resolvedTierName = (membership.tierName as string | undefined) || (tier?.name as string | undefined);

        await sendEmailSafe(env, {
          to: user?.email as string,
          orgId: membership.orgId as string,
          type: 'membership',
          amount: resolvedAmount,
          name: user?.displayName as string | undefined,
          description: resolvedTierName,
          transactionId: membership.id as string,
          cid,
        });
      }
    }

    if (tx.type === 'subscription') {
      await notifySubscriptionsFinalize(env, tx, cid);
    }
  }
}

async function processFailed(depositId: string, reason: string, env: Env, accessToken: string, projectId: string, cid: string): Promise<void> {
  const txs = await firestoreQuery('transactions', 'depositId', depositId, accessToken, projectId);
  for (const tx of txs) {
    if (tx.status === 'failed' || tx.processedAt) {
      console.log(`[${cid}] skipping already-processed transaction ${tx.id} for depositId=${depositId}`);
      continue;
    }
    if (tx.status === 'completed') {
      console.log(`[${cid}] skipping completed transaction ${tx.id} for depositId=${depositId}`);
      continue;
    }
    await firestoreUpdate('transactions', tx.id, { status: 'failed', processedAt: new Date().toISOString(), failureReason: reason }, accessToken, projectId);

    if (tx.type === 'donation') {
      const donations = await firestoreQuery('donations', 'depositId', depositId, accessToken, projectId);
      for (const donation of donations) {
        if (donation.status === 'failed' || donation.status === 'active') continue;
        await firestoreUpdate('donations', donation.id, { status: 'failed' }, accessToken, projectId);

        const user = donation.userId ? await firestoreGet('users', donation.userId as string, accessToken, projectId) : null;
        await sendFailedEmailSafe(env, {
          to: (user?.email as string) || (donation.donorEmail as string),
          orgId: donation.orgId as string,
          type: 'donation',
          amount: (donation.amount as number) || (tx.amount as number) || 0,
          name: (user?.displayName as string) || (donation.donorName as string),
          reason,
          cid,
        });
      }
    }

    if (tx.type === 'membership') {
      const memberships = await firestoreQuery('memberships', 'depositId', depositId, accessToken, projectId);
      for (const membership of memberships) {
        if (membership.status === 'failed' || membership.status === 'active') continue;
        await firestoreUpdate('memberships', membership.id, { status: 'failed' }, accessToken, projectId);

        if (membership.orgId && membership.userId) {
          const currentMember = await firestoreGet(
            `organizations/${membership.orgId}/members`,
            membership.userId as string,
            accessToken,
            projectId
          );
          if (currentMember && currentMember.status !== 'active' && currentMember.depositId === depositId) {
            await firestoreUpdate(
              `organizations/${membership.orgId}/members`,
              membership.userId as string,
              { status: 'failed' },
              accessToken,
              projectId
            );
          }
        }

        const user = membership.userId ? await firestoreGet('users', membership.userId as string, accessToken, projectId) : null;
        await sendFailedEmailSafe(env, {
          to: user?.email as string,
          orgId: membership.orgId as string,
          type: 'membership',
          amount: (membership.amount as number) || (tx.amount as number) || 0,
          name: user?.displayName as string,
          reason,
          cid,
        });
      }
    }

    if (tx.type === 'subscription') {
      await notifySubscriptionsFailure(env, tx, reason, cid);
    }
  }
}

async function sendEmailSafe(env: Env, params: { to?: string; orgId: string; type: string; amount: number; name?: string; description?: string; transactionId: string; cid: string }): Promise<void> {
  if (!params.to || !env.QUORUM_COMM_URL || !env.API_KEY || params.amount <= 0) return;
  try {
    const res = await fetch(`${env.QUORUM_COMM_URL}/send-confirmation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': env.API_KEY },
      body: JSON.stringify({
        to: params.to,
        orgId: params.orgId,
        type: params.type,
        amount: params.amount,
        currency: 'USD',
        transactionId: params.transactionId,
        toName: params.name,
        description: params.description,
      }),
    });
    if (!res.ok) console.error(`[${params.cid}] send-confirmation failed: ${res.status}`);
    else console.log(`[${params.cid}] confirmation email sent to ${params.to}`);
  } catch (err) {
    console.error(`[${params.cid}] email send error`, err);
  }
}

async function sendFailedEmailSafe(env: Env, params: { to?: string; orgId: string; type: string; amount: number; name?: string; reason: string; cid: string }): Promise<void> {
  if (!params.to || !env.QUORUM_COMM_URL || !env.API_KEY || params.amount <= 0) return;
  try {
    const res = await fetch(`${env.QUORUM_COMM_URL}/send-failure`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': env.API_KEY },
      body: JSON.stringify({
        to: params.to,
        orgId: params.orgId,
        type: params.type,
        amount: params.amount,
        currency: 'USD',
        failureReason: params.reason,
        toName: params.name,
      }),
    });
    if (!res.ok) console.error(`[${params.cid}] send-failure failed: ${res.status}`);
    else console.log(`[${params.cid}] failure email sent to ${params.to}`);
  } catch (err) {
    console.error(`[${params.cid}] email send error`, err);
  }
}

async function notifySubscriptionsFinalize(env: Env, tx: Record<string, unknown>, cid: string): Promise<void> {
  if (!env.QUORUM_SUBSCRIPTIONS_URL || !env.API_KEY) {
    console.warn(`[${cid}] QUORUM_SUBSCRIPTIONS_URL not configured, skipping subscription finalization`);
    return;
  }

  try {
    const res = await fetch(`${env.QUORUM_SUBSCRIPTIONS_URL}/finalize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': env.API_KEY,
      },
      body: JSON.stringify({
        orgId: tx.orgId,
        orderId: tx.depositId || tx.referenceId,
        targetPlan: tx.targetPlan,
        subscriptionMonths: tx.subscriptionMonths || 1,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      console.error(`[${cid}] quorum-subscriptions/finalize failed: ${res.status} ${errBody.slice(0, 200)}`);
    } else {
      console.log(`[${cid}] Subscription finalized via quorum-subscriptions for org ${tx.orgId}`);
    }
  } catch (err) {
    console.error(`[${cid}] Failed to call quorum-subscriptions/finalize`, err);
  }
}

async function notifySubscriptionsFailure(env: Env, tx: Record<string, unknown>, reason: string, cid: string): Promise<void> {
  if (!env.QUORUM_SUBSCRIPTIONS_URL || !env.API_KEY) {
    console.warn(`[${cid}] QUORUM_SUBSCRIPTIONS_URL not configured, skipping subscription failure notification`);
    return;
  }

  try {
    const res = await fetch(`${env.QUORUM_SUBSCRIPTIONS_URL}/handle-failure`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': env.API_KEY,
      },
      body: JSON.stringify({
        orgId: tx.orgId,
        orderId: tx.depositId || tx.referenceId,
        reason,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      console.error(`[${cid}] quorum-subscriptions/handle-failure failed: ${res.status} ${errBody.slice(0, 200)}`);
    } else {
      console.log(`[${cid}] Subscription failure notified via quorum-subscriptions for org ${tx.orgId}`);
    }
  } catch (err) {
    console.error(`[${cid}] Failed to call quorum-subscriptions/handle-failure`, err);
  }
}
