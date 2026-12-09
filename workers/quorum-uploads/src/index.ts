import { verifyFirebaseToken, getBearerToken } from './firebase-auth';

interface Env {
  R2_BUCKET: R2Bucket;
  FIREBASE_PROJECT_ID: string;
  ALLOWED_ORIGIN?: string;
}

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
};

const ALLOWED_FOLDERS = new Set(['logos', 'covers', 'campaigns', 'chat', 'general']);
const MAX_SIZE = 5 * 1024 * 1024; // 5MB

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const method = request.method;

    if (method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': getCorsOrigin(request, env),
          'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
          'Vary': 'Origin',
        },
      });
    }

    if (method === 'GET' && url.pathname === '/health') {
      return jsonResp({ status: 'ok', worker: 'quorum-uploads' }, 200, env, request);
    }

    if (method === 'POST' && url.pathname === '/upload') {
      return handleUpload(request, env);
    }

    if (method === 'GET' && url.pathname.startsWith('/files/')) {
      return handleGet(request, env);
    }

    if (method === 'DELETE' && url.pathname.startsWith('/files/')) {
      return handleDelete(request, env);
    }

    return jsonResp({ error: 'Not found' }, 404, env, request);
  },
};

export default worker;

function getCorsOrigin(request?: Request, env?: Env): string {
  const raw = env?.ALLOWED_ORIGIN || 'https://quorum-org-app.vercel.app';
  const allowed = raw.split(',').map((s) => s.trim()).filter(Boolean);
  const reqOrigin = request?.headers.get('Origin');
  if (reqOrigin && allowed.includes(reqOrigin)) return reqOrigin;
  if (allowed.includes('*')) return '*';
  return allowed[0] || 'https://quorum-org-app.vercel.app';
}

function sanitizeKey(rawKey: string): string | null {
  const decoded = decodeURIComponent(rawKey).replace(/^\/+/, '');
  if (!decoded || decoded.includes('..') || decoded.includes('\\')) {
    return null;
  }
  return decoded;
}

async function requireAuth(request: Request, env: Env): Promise<{ uid: string; email?: string } | null> {
  const token = getBearerToken(request);
  if (!token) return null;
  return verifyFirebaseToken(token, env.FIREBASE_PROJECT_ID);
}

async function handleUpload(request: Request, env: Env): Promise<Response> {
  try {
    const auth = await requireAuth(request, env);
    if (!auth) {
      return jsonResp({ error: 'Unauthorized' }, 401, env, request);
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const rawFolder = ((formData.get('folder') as string) || 'general').trim().toLowerCase();
    const folder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : 'general';

    if (!file) {
      return jsonResp({ error: 'No file provided' }, 400, env, request);
    }

    const ext = MIME_TO_EXT[file.type];
    if (!ext) {
      return jsonResp({ error: 'Invalid file type. Allowed: PNG, JPG, GIF, WebP, SVG' }, 400, env, request);
    }

    if (file.size <= 0 || file.size > MAX_SIZE) {
      return jsonResp({ error: 'File must be between 1 byte and 5MB' }, 400, env, request);
    }

    const key = `${folder}/${crypto.randomUUID()}.${ext}`;

    await env.R2_BUCKET.put(key, file.stream(), {
      httpMetadata: { contentType: file.type },
      customMetadata: { uploadedBy: auth.uid },
    });

    const url = `${new URL(request.url).origin}/files/${key}`;

    return jsonResp({ url, key }, 200, env, request);
  } catch (err) {
    console.error('upload error', err);
    return jsonResp({ error: 'Upload failed' }, 500, env, request);
  }
}

async function handleGet(request: Request, env: Env): Promise<Response> {
  try {
    const url = new URL(request.url);
    const key = sanitizeKey(url.pathname.replace('/files/', ''));
    if (!key) {
      return jsonResp({ error: 'Invalid file key' }, 400, env, request);
    }

    const object = await env.R2_BUCKET.get(key);
    if (!object) {
      return jsonResp({ error: 'File not found' }, 404, env, request);
    }

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    headers.set('Access-Control-Allow-Origin', getCorsOrigin(request, env));
    headers.set('Vary', 'Origin');
    headers.set('X-Content-Type-Options', 'nosniff');
    // Sandbox SVG or any served upload so embedded scripts cannot execute on worker origin
    headers.set('Content-Security-Policy', "sandbox; default-src 'none'");

    return new Response(object.body, { headers });
  } catch (err) {
    console.error('get error', err);
    return jsonResp({ error: 'Failed to retrieve file' }, 500, env, request);
  }
}

async function handleDelete(request: Request, env: Env): Promise<Response> {
  try {
    const auth = await requireAuth(request, env);
    if (!auth) {
      return jsonResp({ error: 'Unauthorized' }, 401, env, request);
    }

    const url = new URL(request.url);
    const key = sanitizeKey(url.pathname.replace('/files/', ''));
    if (!key) {
      return jsonResp({ error: 'Invalid file key' }, 400, env, request);
    }

    const existing = await env.R2_BUCKET.head(key);
    if (!existing) {
      return jsonResp({ error: 'File not found' }, 404, env, request);
    }

    const ownerUid = existing.customMetadata?.uploadedBy;
    if (ownerUid && ownerUid !== auth.uid) {
      return jsonResp({ error: 'Forbidden' }, 403, env, request);
    }

    await env.R2_BUCKET.delete(key);
    return jsonResp({ success: true }, 200, env, request);
  } catch (err) {
    console.error('delete error', err);
    return jsonResp({ error: 'Failed to delete file' }, 500, env, request);
  }
}

function jsonResp(data: unknown, status = 200, env?: Env, request?: Request): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': getCorsOrigin(request, env),
      'Vary': 'Origin',
    },
  });
}
