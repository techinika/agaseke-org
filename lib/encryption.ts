export const ROOM_SHARED_KEY_SCOPE = 'room-shared-v1';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

async function getKey(roomId: string, userId: string): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(roomId + userId + 'agaseke-chat-key-v1'),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: encoder.encode('agaseke-chat-salt'),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function encryptMessage(
  content: string,
  roomId: string,
  userId: string
): Promise<string> {
  try {
    const key = await getKey(roomId, userId);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encoded = encoder.encode(content);
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      encoded
    );
    const combined = new Uint8Array(iv.length + encrypted.byteLength);
    combined.set(iv);
    combined.set(new Uint8Array(encrypted), iv.length);
    return bytesToBase64(combined);
  } catch {
    return content;
  }
}

export async function decryptMessage(
  encryptedContent: string,
  roomId: string,
  userId: string
): Promise<string> {
  try {
    const key = await getKey(roomId, userId);
    const raw = atob(encryptedContent);
    const combined = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) {
      combined[i] = raw.charCodeAt(i);
    }
    const iv = combined.slice(0, 12);
    const data = combined.slice(12);
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      data
    );
    return decoder.decode(decrypted);
  } catch {
    return encryptedContent;
  }
}

export async function generateRoomKey(roomId: string): Promise<string> {
  const key = await getKey(roomId, 'system');
  const exported = await crypto.subtle.exportKey('raw', key);
  return bytesToBase64(new Uint8Array(exported));
}
