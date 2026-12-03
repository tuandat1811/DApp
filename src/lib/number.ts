import { getT } from '@/i18n';
import { unitLabel } from '@/i18n/units';

/**
 * Parses a number typed by a person: "1,5" and "1.5" both work.
 * Returns null for an empty string and NaN for anything that is not a number ≥ 0.
 */
export function parseDecimal(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const n = Number(trimmed.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

/** 1.5 → "1,5" in Vietnamese, "1.5" in English; drops trailing zeros. */
export function formatDecimal(n: number): string {
  return Number(n.toFixed(2)).toString().replace('.', getT().number.decimalSeparator);
}

/** "10 quả" / "10 pcs", "1,5 kg"; empty when there is no number, since a bare unit says nothing. */
export function formatQuantity(quantity: number | null, unit: string | null): string {
  if (quantity == null) return '';
  const n = formatDecimal(quantity);
  return unit ? `${n} ${unitLabel(unit)}` : n;
}

/** 45 → "45 phút", 75 → "1 giờ 15 phút" (or "1 h 15 min"). */
export function formatMinutes(minutes: number): string {
  const t = getT().number;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return t.minutes(m);
  return m === 0 ? t.hours(h) : t.hoursMinutes(h, m);
}
