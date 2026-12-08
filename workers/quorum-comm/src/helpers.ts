export interface Env {
  FIREBASE_ADMIN_CLIENT_EMAIL: string;
  FIREBASE_ADMIN_PRIVATE_KEY: string;
  FIREBASE_PROJECT_ID: string;
  API_KEY: string;
  RESEND_API_KEY: string;
  RESEND_FROM_EMAIL?: string;
  DEFAULT_FROM_EMAIL?: string;
  DEFAULT_FROM_NAME?: string;
  APP_URL?: string;
  ALLOWED_ORIGIN?: string;
}

export interface EmailRequest {
  to: string;
  toName?: string;
  subject: string;
  html: string;
  text?: string;
  orgId?: string;
}

export function generateCorrelationId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getCorsOrigin(request?: Request, env?: Env): string {
  const raw = env?.ALLOWED_ORIGIN || 'https://quorum-org-app.vercel.app';
  const allowed = raw.split(',').map((s) => s.trim()).filter(Boolean);
  const reqOrigin = request?.headers.get('Origin');
  if (reqOrigin && allowed.includes(reqOrigin)) return reqOrigin;
  if (allowed.includes('*')) return '*';
  return allowed[0] || 'https://quorum-org-app.vercel.app';
}

export function jsonResp(data: unknown, status = 200, env?: Env, request?: Request): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': getCorsOrigin(request, env),
      'Vary': 'Origin',
    },
  });
}

export function errorResp(message: string, status = 500, env?: Env, request?: Request): Response {
  return jsonResp({ error: message }, status, env, request);
}

export function isValidEmail(email: unknown): email is string {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function getProjectId(env: Env): string {
  if (env.FIREBASE_PROJECT_ID) return env.FIREBASE_PROJECT_ID;
  const domain = env.FIREBASE_ADMIN_CLIENT_EMAIL?.split('@')[1] || '';
  return domain.replace(/(\.iam)?\.gserviceaccount\.com$/, '');
}

// Firebase Admin REST API helpers
let cachedAccessToken: { token: string; expiresAt: number } | null = null;

export async function getFirebaseAccessToken(
  email: string,
  privateKey: string,
): Promise<string> {
  if (cachedAccessToken && Date.now() < cachedAccessToken.expiresAt) {
    return cachedAccessToken.token;
  }

  const now = Math.floor(Date.now() / 1000);
  const expiry = now + 3600;

  const header = { alg: 'RS256', typ: 'JWT' };
  const claimSet = {
    iss: email,
    scope: 'https://www.googleapis.com/auth/firebase',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: expiry,
  };

  const encodedHeader = btoa(JSON.stringify(header))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  const encodedClaimSet = btoa(JSON.stringify(claimSet))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  const signatureInput = `${encodedHeader}.${encodedClaimSet}`;

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(privateKey),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    new TextEncoder().encode(signatureInput),
  );
  const encodedSignature = btoa(
    String.fromCharCode(...new Uint8Array(signature)),
  )
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const jwt = `${signatureInput}.${encodedSignature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}`,
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(
      `Firebase token request failed: ${tokenRes.status} ${errText.slice(0, 300)}`,
    );
  }

  const tokenData = (await tokenRes.json()) as { access_token: string; expires_in: number };
  cachedAccessToken = {
    token: tokenData.access_token,
    expiresAt: Date.now() + (tokenData.expires_in - 60) * 1000,
  };
  return tokenData.access_token;
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const cleaned = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\\n/g, '')
    .replace(/\s/g, '');
  const binaryString = atob(cleaned);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function firestoreGet(
  collection: string,
  docId: string,
  accessToken: string,
  projectId: string,
): Promise<Record<string, unknown> | null> {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collection}/${docId}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return null;
  const doc = (await res.json()) as Record<string, unknown>;
  return firestoreDocToData(doc);
}

function firestoreDocToData(
  doc: Record<string, unknown>,
): Record<string, unknown> {
  const fields = doc.fields as
    | Record<string, Record<string, unknown>>
    | undefined;
  if (!fields) return {};
  const result: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(fields)) {
    if ('stringValue' in field) result[key] = field.stringValue;
    else if ('integerValue' in field) result[key] = Number(field.integerValue);
    else if ('doubleValue' in field) result[key] = field.doubleValue;
    else if ('booleanValue' in field) result[key] = field.booleanValue;
    else if ('timestampValue' in field) result[key] = field.timestampValue;
    else if ('nullValue' in field) result[key] = null;
    else if ('arrayValue' in field) {
      const vals =
        (field.arrayValue as { values?: Record<string, unknown>[] }).values ||
        [];
      result[key] = vals.map((v) => ('stringValue' in v ? v.stringValue : v));
    }
  }
  return result;
}
