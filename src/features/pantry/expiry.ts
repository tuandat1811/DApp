import { daysBetween, shortDate, type DateKey } from '@/lib/date';

/** Items expiring within this many days count as "sắp hết hạn". */
export const SOON_DAYS = 3;

export type ExpiryStatus = 'expired' | 'soon' | 'ok' | 'none';

export function expiryStatus(expiresAt: DateKey | null, today: DateKey): ExpiryStatus {
  if (!expiresAt) return 'none';
  const days = daysBetween(today, expiresAt);
  if (days < 0) return 'expired';
  if (days <= SOON_DAYS) return 'soon';
  return 'ok';
}

export function expiryLabel(expiresAt: DateKey | null, today: DateKey): string {
  if (!expiresAt) return '';
  const days = daysBetween(today, expiresAt);
  if (days < -1) return `Hết hạn ${-days} ngày trước`;
  if (days === -1) return 'Hết hạn hôm qua';
  if (days === 0) return 'Hết hạn hôm nay';
  if (days === 1) return 'Hết hạn ngày mai';
  if (days <= SOON_DAYS) return `Còn ${days} ngày`;
  return `HSD ${shortDate(expiresAt)}`;
}

/** 1.5 → "1,5"; drops trailing zeros. */
export function formatQuantity(quantity: number | null, unit: string | null): string {
  // A bare unit ("quả") says nothing without a number.
  if (quantity == null) return '';
  const n = Number(quantity.toFixed(2)).toString().replace('.', ',');
  return unit ? `${n} ${unit}` : n;
}
