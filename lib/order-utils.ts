import { getAppUrl } from '@/lib/app-url';

export function generateOrderId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function getReturnUrl(slug: string, depositId: string, type: 'donation' | 'membership'): string {
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : getAppUrl();
  return `${baseUrl}/org/${slug}/payment/return/${depositId}/${type}`;
}
