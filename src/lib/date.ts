import { getT } from '@/i18n';

/** A local calendar day as "YYYY-MM-DD". Stored as text so time zones never shift it. */
export type DateKey = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function toDateKey(date: Date): DateKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromDateKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayKey(): DateKey {
  return toDateKey(new Date());
}

export function addDays(key: DateKey, days: number): DateKey {
  const date = fromDateKey(key);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: DateKey, to: DateKey): number {
  return Math.round((fromDateKey(to).getTime() - fromDateKey(from).getTime()) / 86_400_000);
}

/** "Today", "Tomorrow", "Yesterday", or the weekday name, in the app's language. */
export function relativeDayName(key: DateKey, today: DateKey = todayKey()): string {
  const t = getT().date;
  if (key === today) return t.today;
  if (key === addDays(today, 1)) return t.tomorrow;
  if (key === addDays(today, -1)) return t.yesterday;
  return t.weekdays[fromDateKey(key).getDay()];
}

/** "Thứ ba, 03/12/2026" / "Tuesday, Dec 3, 2026". */
export function longDate(key: DateKey): string {
  const t = getT().date;
  const date = fromDateKey(key);
  return t.long(t.weekdays[date.getDay()], date.getDate(), date.getMonth() + 1, date.getFullYear());
}

/** "03/12" / "Dec 3". */
export function shortDate(key: DateKey): string {
  const date = fromDateKey(key);
  return getT().date.short(date.getDate(), date.getMonth() + 1);
}
