import { MEDIA_URL } from '@/lib/config';
import type { MediaRef } from '@/lib/types';

// Website copy can reference live values, e.g. "Free pickup from ₹{{config.freeDeliveryThreshold}}".
export function fillBindings(text: unknown, sources: Record<string, Record<string, unknown> | undefined>): string {
  if (typeof text !== 'string') return '';
  return text.replace(/\{\{\s*(\w+)\.(\w+)\s*\}\}/g, (match, source, key) => {
    const value = sources[source]?.[key];
    return value === undefined || value === null ? match : String(value);
  });
}

export function mediaUrl(ref: MediaRef | undefined): string | null {
  const url = ref?.asset?.url;
  if (!url) return null;
  const absolute = /^https?:\/\//.test(url) ? url : `${MEDIA_URL}${url}`;
  return `${absolute}${absolute.includes('?') ? '&' : '?'}v=${ref?.asset?.version ?? 1}`;
}

export function visibleSorted<T extends { isVisible?: boolean; isActive?: boolean; sortOrder?: number }>(items: T[] | undefined): T[] {
  return (items ?? [])
    .filter(item => item.isVisible !== false && item.isActive !== false)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
}

export const rupees = (amount: number) => `₹${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;

// Short order reference, the same form the website shows (last six characters).
export const orderRef = (order: { orderNumber?: string; _id: string }) => `#${(order.orderNumber || order._id).slice(-6)}`;
