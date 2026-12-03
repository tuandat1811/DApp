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

/** 1.5 → "1,5"; drops trailing zeros. */
export function formatDecimal(n: number): string {
  return Number(n.toFixed(2)).toString().replace('.', ',');
}

/** "10 quả", "1,5 kg"; empty when there is no number, since a bare unit says nothing. */
export function formatQuantity(quantity: number | null, unit: string | null): string {
  if (quantity == null) return '';
  const n = formatDecimal(quantity);
  return unit ? `${n} ${unit}` : n;
}

/** 45 → "45 phút", 75 → "1 giờ 15 phút". */
export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} phút`;
  return m === 0 ? `${h} giờ` : `${h} giờ ${m} phút`;
}
