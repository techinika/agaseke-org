import {
  Env,
  EmailRequest,
  generateCorrelationId,
  getCorsOrigin,
  jsonResp,
  errorResp,
  isValidEmail,
  getProjectId,
  getFirebaseAccessToken,
  firestoreGet,
} from './helpers';
import { sendViaResend } from './resend';
import {
  paymentConfirmationTemplate,
  paymentFailedTemplate,
  paymentReminderTemplate,
} from './templates';

export default {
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
          'Access-Control-Allow-Headers': 'Content-Type, X-API-Key',
          'Vary': 'Origin',
        },
      });
    }

    if (method === 'POST' && path === '/send') {
      return handleSend(request, env);
    }
    if (method === 'POST' && path === '/send-confirmation') {
      return handleSendConfirmation(request, env);
    }
    if (method === 'POST' && path === '/send-failure') {
      return handleSendFailure(request, env);
    }
    if (method === 'POST' && path === '/send-reminder') {
      return handleSendReminder(request, env);
    }
    if (method === 'POST' && path === '/notify-admins') {
      return handleNotifyAdmins(request, env);
    }
    if (method === 'GET' && path === '/health') {
      return jsonResp({ status: 'ok', worker: 'quorum-comm' }, 200, env, request);
    }

    return errorResp('Not found', 404, env, request);
  },
};

function verifyApiKey(request: Request, env: Env): boolean {
  const apiKey = request.headers.get('X-API-Key');
  return !!env.API_KEY && apiKey === env.API_KEY;
}

function getFromAddress(env: Env, orgName?: string): string {
  const fromEmail = env.RESEND_FROM_EMAIL || env.DEFAULT_FROM_EMAIL || 'noreply@quorum.app';
  const fromName = (orgName || env.DEFAULT_FROM_NAME || 'Quorum').replace(/[<>"]/g, '');
  return `${fromName} <${fromEmail}>`;
}

function getAppUrl(env: Env): string {
  return env.APP_URL || 'https://quorum-org-app.vercel.app';
}

async function sendEmail(env: Env, to: string, subject: string, html: string, orgName?: string, cid?: string): Promise<void> {
  const from = getFromAddress(env, orgName);
  await sendViaResend(env.RESEND_API_KEY, { to, from, subject, html });
  if (cid) console.log(`[${cid}] Email sent to ${to}: ${subject}`);
}

interface OrgBranding {
  orgName?: string;
  orgLogoURL?: string;
  brandColor?: string;
  websiteUrl?: string;
  contactEmail?: string;
  contactPhone?: string;
  footerText?: string;
  slug?: string;
  adminIds?: string[];
}

function extractBranding(org: Record<string, unknown> | null): OrgBranding {
  if (!org) return {};
  return {
    orgName: org.name as string | undefined,
    orgLogoURL: org.logoURL as string | undefined,
    brandColor: org.brandColor as string | undefined,
    websiteUrl: org.websiteUrl as string | undefined,
    contactEmail: org.contactEmail as string | undefined,
    contactPhone: org.contactPhone as string | undefined,
    footerText: org.footerText as string | undefined,
    slug: org.slug as string | undefined,
    adminIds: (org.adminIds as string[]) || [],
  };
}

async function getOrgBranding(orgId: string, env: Env): Promise<OrgBranding> {
  const accessToken = await getFirebaseAccessToken(env.FIREBASE_ADMIN_CLIENT_EMAIL, env.FIREBASE_ADMIN_PRIVATE_KEY);
  const org = await firestoreGet('organizations', orgId, accessToken, getProjectId(env));
  return extractBranding(org);
}

async function handleSend(request: Request, env: Env): Promise<Response> {
  const cid = generateCorrelationId('cs');
  try {
    if (!verifyApiKey(request, env)) return errorResp('Unauthorized', 401, env, request);

    const body = await request.json();
    const { to, subject, html } = body as EmailRequest;

    if (!isValidEmail(to) || !subject || !html) {
      return errorResp('Missing or invalid fields: to, subject, html', 400, env, request);
    }

    await sendEmail(env, to.trim(), subject, html, undefined, cid);
    return jsonResp({ success: true, correlationId: cid }, 200, env, request);
  } catch (error) {
    console.error(`[${cid}] Send failed:`, error);
    return errorResp(`Email send failed: ${error instanceof Error ? error.message : 'Unknown error'}`, 500, env, request);
  }
}

async function handleSendConfirmation(request: Request, env: Env): Promise<Response> {
  const cid = generateCorrelationId('cc');
  try {
    if (!verifyApiKey(request, env)) return errorResp('Unauthorized', 401, env, request);

    const body = await request.json();
    const { to, toName, orgId, type, amount, currency, transactionId, description } = body as {
      to: string;
      toName?: string;
      orgId: string;
      type: 'donation' | 'membership';
      amount: number;
      currency: string;
      transactionId: string;
      description?: string;
    };

    if (!isValidEmail(to) || !orgId || typeof amount !== 'number' || amount <= 0 || !transactionId) {
      return errorResp('Missing or invalid required fields', 400, env, request);
    }

    const branding = await getOrgBranding(orgId, env);

    const html = paymentConfirmationTemplate({
      recipientName: toName || 'User',
      amount: amount.toFixed(2),
      currency: currency || 'USD',
      type,
      orgName: branding.orgName || 'Organization',
      orgLogoURL: branding.orgLogoURL,
      brandColor: branding.brandColor,
      transactionId,
      date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
      description,
      websiteUrl: branding.websiteUrl,
      contactEmail: branding.contactEmail,
      contactPhone: branding.contactPhone,
      footerText: branding.footerText,
      appUrl: getAppUrl(env),
    });

    const subject = `${type === 'donation' ? 'Donation Receipt' : 'Payment Confirmed'} — ${branding.orgName || 'Organization'}`;
    await sendEmail(env, to.trim(), subject, html, branding.orgName, cid);

    console.log(`[${cid}] Confirmation sent to ${to} for ${currency} ${amount}`);
    return jsonResp({ success: true, correlationId: cid }, 200, env, request);
  } catch (error) {
    console.error(`[${cid}] Confirmation failed:`, error);
    return errorResp(`Email send failed: ${error instanceof Error ? error.message : 'Unknown error'}`, 500, env, request);
  }
}

async function handleSendFailure(request: Request, env: Env): Promise<Response> {
  const cid = generateCorrelationId('cf');
  try {
    if (!verifyApiKey(request, env)) return errorResp('Unauthorized', 401, env, request);

    const body = await request.json();
    const { to, toName, orgId, type, amount, currency, failureReason, retryUrl } = body as {
      to: string;
      toName?: string;
      orgId: string;
      type: 'donation' | 'membership';
      amount: number;
      currency: string;
      failureReason?: string;
      retryUrl?: string;
    };

    if (!isValidEmail(to) || !orgId || typeof amount !== 'number' || amount <= 0) {
      return errorResp('Missing or invalid required fields', 400, env, request);
    }

    const branding = await getOrgBranding(orgId, env);
    const appUrl = getAppUrl(env);

    const html = paymentFailedTemplate({
      recipientName: toName || 'User',
      amount: amount.toFixed(2),
      currency: currency || 'USD',
      type,
      orgName: branding.orgName || 'Organization',
      orgLogoURL: branding.orgLogoURL,
      brandColor: branding.brandColor,
      failureReason,
      date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
      retryUrl: retryUrl || (branding.slug ? `${appUrl}/org/${branding.slug}/${type === 'donation' ? 'donate' : 'join'}` : undefined),
      websiteUrl: branding.websiteUrl,
      contactEmail: branding.contactEmail,
      contactPhone: branding.contactPhone,
      footerText: branding.footerText,
      appUrl,
    });

    await sendEmail(env, to.trim(), `Payment Failed — ${branding.orgName || 'Organization'}`, html, branding.orgName, cid);

    console.log(`[${cid}] Failure notification sent to ${to}`);
    return jsonResp({ success: true, correlationId: cid }, 200, env, request);
  } catch (error) {
    console.error(`[${cid}] Failure notification failed:`, error);
    return errorResp(`Email send failed: ${error instanceof Error ? error.message : 'Unknown error'}`, 500, env, request);
  }
}

async function handleSendReminder(request: Request, env: Env): Promise<Response> {
  const cid = generateCorrelationId('cr');
  try {
    if (!verifyApiKey(request, env)) return errorResp('Unauthorized', 401, env, request);

    const body = await request.json();
    const { to, toName, orgId, type, amount, currency, renewalDate, renewUrl } = body as {
      to: string;
      toName?: string;
      orgId: string;
      type: 'donation' | 'membership';
      amount: number;
      currency: string;
      renewalDate: string;
      renewUrl?: string;
    };

    if (!isValidEmail(to) || !orgId || typeof amount !== 'number' || amount <= 0) {
      return errorResp('Missing or invalid required fields', 400, env, request);
    }

    const branding = await getOrgBranding(orgId, env);
    const appUrl = getAppUrl(env);

    const html = paymentReminderTemplate({
      recipientName: toName || 'User',
      amount: amount.toFixed(2),
      currency: currency || 'USD',
      type,
      orgName: branding.orgName || 'Organization',
      orgLogoURL: branding.orgLogoURL,
      brandColor: branding.brandColor,
      renewalDate,
      renewUrl: renewUrl || (branding.slug ? `${appUrl}/org/${branding.slug}/${type === 'donation' ? 'donate' : 'join'}` : undefined),
      websiteUrl: branding.websiteUrl,
      contactEmail: branding.contactEmail,
      contactPhone: branding.contactPhone,
      footerText: branding.footerText,
      appUrl,
    });

    await sendEmail(env, to.trim(), `Renewal Reminder — ${branding.orgName || 'Organization'}`, html, branding.orgName, cid);

    console.log(`[${cid}] Reminder sent to ${to}`);
    return jsonResp({ success: true, correlationId: cid }, 200, env, request);
  } catch (error) {
    console.error(`[${cid}] Reminder failed:`, error);
    return errorResp(`Email send failed: ${error instanceof Error ? error.message : 'Unknown error'}`, 500, env, request);
  }
}

async function handleNotifyAdmins(request: Request, env: Env): Promise<Response> {
  const cid = generateCorrelationId('cn');
  try {
    if (!verifyApiKey(request, env)) return errorResp('Unauthorized', 401, env, request);

    const body = await request.json();
    const { orgId, subject, html } = body as {
      orgId: string;
      subject: string;
      html: string;
    };

    if (!orgId || !subject || !html) {
      return errorResp('Missing required fields', 400, env, request);
    }

    const accessToken = await getFirebaseAccessToken(env.FIREBASE_ADMIN_CLIENT_EMAIL, env.FIREBASE_ADMIN_PRIVATE_KEY);
    const projectId = getProjectId(env);
    const org = await firestoreGet('organizations', orgId, accessToken, projectId);
    if (!org) return errorResp('Organization not found', 404, env, request);

    const branding = extractBranding(org);
    const adminIds = branding.adminIds || [];

    const users = await Promise.all(
      adminIds.map((uid) => firestoreGet('users', uid, accessToken, projectId))
    );
    const emails = Array.from(
      new Set(
        users
          .map((u) => u?.email)
          .filter((e): e is string => isValidEmail(e))
          .map((e) => e.trim())
      )
    );

    const results = await Promise.allSettled(
      emails.map((email) => sendEmail(env, email, subject, html, branding.orgName, cid))
    );
    const sentCount = results.filter((r) => r.status === 'fulfilled').length;

    console.log(`[${cid}] Admin notification sent to ${sentCount}/${emails.length} admins for org ${orgId}`);
    return jsonResp({ success: true, sentCount, correlationId: cid }, 200, env, request);
  } catch (error) {
    console.error(`[${cid}] Admin notification failed:`, error);
    return errorResp(`Email send failed: ${error instanceof Error ? error.message : 'Unknown error'}`, 500, env, request);
  }
}
