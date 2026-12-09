export interface Env {
  PESAPAL_CONSUMER_KEY: string;
  PESAPAL_CONSUMER_SECRET: string;
  PESAPAL_BASE_URL: string;
  PESAPAL_IPN_URL_ID: string;
  FIREBASE_ADMIN_CLIENT_EMAIL: string;
  FIREBASE_ADMIN_PRIVATE_KEY: string;
  FIREBASE_PROJECT_ID?: string;
  CRON_SECRET: string;
  API_KEY: string;
  ALLOWED_ORIGIN?: string;
  APP_URL?: string;
  QUORUM_COMM_URL?: string;
  QUORUM_SUBSCRIPTIONS_URL?: string;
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

export function isAllowedReturnUrl(raw: string, request: Request, env: Env): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const allowedOrigins = new Set<string>();
    if (env.APP_URL) {
      try {
        allowedOrigins.add(new URL(env.APP_URL).origin);
      } catch {
        // Ignore malformed APP_URL
      }
    }
    if (env.ALLOWED_ORIGIN) {
      for (const entry of env.ALLOWED_ORIGIN.split(',')) {
        const trimmed = entry.trim();
        if (!trimmed || trimmed === '*') continue;
        try {
          allowedOrigins.add(new URL(trimmed).origin);
        } catch {
          // Ignore malformed entry
        }
      }
    }
    const reqOrigin = request.headers.get('Origin');
    if (reqOrigin) {
      try {
        allowedOrigins.add(new URL(reqOrigin).origin);
      } catch {
        // Ignore
      }
    }
    if (allowedOrigins.size === 0) return true;
    return allowedOrigins.has(parsed.origin);
  } catch {
    return false;
  }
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

export function getProjectId(env: Env): string {
  if (env.FIREBASE_PROJECT_ID) return env.FIREBASE_PROJECT_ID;
  const domain = env.FIREBASE_ADMIN_CLIENT_EMAIL?.split('@')[1] || '';
  return domain.replace(/(\.iam)?\.gserviceaccount\.com$/, '');
}

// Firebase Admin REST API helpers
let cachedAccessToken: { token: string; expiresAt: number } | null = null;

export async function getFirebaseAccessToken(email: string, privateKey: string): Promise<string> {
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

  const encodedHeader = btoa(JSON.stringify(header)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const encodedClaimSet = btoa(JSON.stringify(claimSet)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const signatureInput = `${encodedHeader}.${encodedClaimSet}`;

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(privateKey),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', cryptoKey, new TextEncoder().encode(signatureInput));
  const encodedSignature = btoa(String.fromCharCode(...new Uint8Array(signature)))
    .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

  const jwt = `${signatureInput}.${encodedSignature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}`,
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`Firebase token request failed: ${tokenRes.status} ${errText.slice(0, 300)}`);
  }

  const tokenData = (await tokenRes.json()) as { access_token: string; expires_in: number };
  cachedAccessToken = { token: tokenData.access_token, expiresAt: Date.now() + (tokenData.expires_in - 60) * 1000 };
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

function encodeValue(value: unknown): Record<string, unknown> {
  if (value === undefined || value === null) {
    return { nullValue: null };
  }
  if (value instanceof Date) {
    return { timestampValue: value.toISOString() };
  }
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map(encodeValue) } };
  }
  if (typeof value === 'string') {
    return { stringValue: value };
  }
  if (typeof value === 'number') {
    return { doubleValue: value };
  }
  if (typeof value === 'boolean') {
    return { booleanValue: value };
  }
  return { stringValue: String(value) };
}

function encodeFields(data: Record<string, unknown>): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;
    fields[key] = encodeValue(value);
  }
  return fields;
}

export async function firestoreGet(
  collection: string,
  docId: string,
  accessToken: string,
  projectId: string
): Promise<(Record<string, unknown> & { id: string }) | null> {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collection}/${docId}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) return null;
  const doc = (await res.json()) as Record<string, unknown>;
  return { id: docId, ...firestoreDocToData(doc) };
}

export async function firestoreQuery(
  collection: string,
  field: string,
  value: string,
  accessToken: string,
  projectId: string,
  parentPath?: string,
  limitCount?: number
): Promise<Array<Record<string, unknown> & { id: string }>> {
  const url = parentPath
    ? `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${parentPath}:runQuery`
    : `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery`;

  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId: collection }],
    where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: value } } },
  };
  if (limitCount && limitCount > 0) {
    structuredQuery.limit = limitCount;
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredQuery }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(`firestoreQuery(${collection}) failed: ${res.status} ${errText.slice(0, 200)}`);
    return [];
  }
  const results = (await res.json()) as Array<Record<string, unknown>>;
  return results
    .filter((r) => r.document)
    .map((r) => {
      const doc = r.document as Record<string, unknown>;
      const name = doc.name as string;
      const id = name.split('/').pop() || '';
      return { id, ...firestoreDocToData(doc) };
    });
}

export async function firestoreCreate(
  collectionPath: string,
  data: Record<string, unknown>,
  accessToken: string,
  projectId: string
): Promise<string> {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collectionPath}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: encodeFields(data) }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`firestoreCreate(${collectionPath}) failed: ${res.status} ${errText.slice(0, 300)}`);
  }
  const doc = (await res.json()) as { name: string };
  return doc.name.split('/').pop() || '';
}

export async function firestoreSet(
  collectionPath: string,
  docId: string,
  data: Record<string, unknown>,
  accessToken: string,
  projectId: string
): Promise<void> {
  const fields = encodeFields(data);
  const keys = Object.keys(fields);
  const maskParams = keys.map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collectionPath}/${docId}?${maskParams}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`firestoreSet(${collectionPath}/${docId}) failed: ${res.status} ${errText.slice(0, 300)}`);
  }
}

export async function firestoreUpdate(
  collection: string,
  docId: string,
  data: Record<string, unknown>,
  accessToken: string,
  projectId: string
): Promise<void> {
  const fields = encodeFields(data);
  const keys = Object.keys(fields);
  if (keys.length === 0) return;

  const maskParams = keys.map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collection}/${docId}?${maskParams}`;

  const res = await fetch(url, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`firestoreUpdate(${collection}/${docId}) failed: ${res.status} ${errText.slice(0, 300)}`);
  }
}

export async function firestoreArrayUnion(
  collectionPath: string,
  docId: string,
  field: string,
  values: string[],
  accessToken: string,
  projectId: string
): Promise<void> {
  const documentPath = `projects/${projectId}/databases/(default)/documents/${collectionPath}/${docId}`;
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:commit`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      writes: [{
        transform: {
          document: documentPath,
          fieldTransforms: [{
            fieldPath: field,
            appendMissingElements: {
              values: values.map((v) => ({ stringValue: v })),
            },
          }],
        },
      }],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`firestoreArrayUnion(${collectionPath}/${docId}.${field}) failed: ${res.status} ${errText.slice(0, 300)}`);
  }
}

export async function firestoreIncrementField(
  collectionPath: string,
  docId: string,
  field: string,
  amount: number,
  accessToken: string,
  projectId: string
): Promise<void> {
  const documentPath = `projects/${projectId}/databases/(default)/documents/${collectionPath}/${docId}`;
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:commit`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      writes: [{
        transform: {
          document: documentPath,
          fieldTransforms: [{
            fieldPath: field,
            increment: { doubleValue: amount },
          }],
        },
      }],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`firestoreIncrementField(${collectionPath}/${docId}.${field}) failed: ${res.status} ${errText.slice(0, 300)}`);
  }
}

function firestoreDocToData(doc: Record<string, unknown>): Record<string, unknown> {
  const fields = doc.fields as Record<string, Record<string, unknown>> | undefined;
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
      const vals = (field.arrayValue as { values?: Record<string, unknown>[] }).values || [];
      result[key] = vals.map((v) => ('stringValue' in v ? v.stringValue : v));
    }
  }
  return result;
}
