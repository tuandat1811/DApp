import type { Repeat } from '@/db/schema';
import { addDays, fromDateKey, toDateKey, type DateKey } from '@/lib/date';

/** The day `months` months after `key`, on the same day of the month or the month's last day. */
function addMonths(key: DateKey, months: number): DateKey {
  const start = fromDateKey(key);
  const target = new Date(start.getFullYear(), start.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(start.getDate(), lastDay));
  return toDateKey(target);
}

/** The `n`-th repeat after `from`, counted from `from` so the 31st stays the 31st. */
function step(from: DateKey, repeat: Repeat, n: number): DateKey {
  if (repeat === 'daily') return addDays(from, n);
  if (repeat === 'weekly') return addDays(from, 7 * n);
  return addMonths(from, n);
}

/**
 * When the next one is due, after one due on `dueDate` is ticked off on `doneOn`: the first repeat
 * after both, so a daily task finished late does not leave a pile of past days behind it.
 */
export function nextDueDate(dueDate: DateKey, repeat: Repeat, doneOn: DateKey): DateKey {
  const after = dueDate > doneOn ? dueDate : doneOn;
  let n = 1;
  let next = step(dueDate, repeat, n);
  while (next <= after) next = step(dueDate, repeat, ++n);
  return next;
}
