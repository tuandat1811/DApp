import { getT } from '@/i18n';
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
  const t = getT().fridge.expiry;
  const days = daysBetween(today, expiresAt);
  if (days < -1) return t.daysAgo(-days);
  if (days === -1) return t.yesterday;
  if (days === 0) return t.today;
  if (days === 1) return t.tomorrow;
  if (days <= SOON_DAYS) return t.daysLeft(days);
  return t.bestBefore(shortDate(expiresAt));
}
