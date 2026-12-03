/**
 * Just enough unit maths to add and subtract amounts written in different units of the
 * same kind (g and kg, ml and l). Anything else only combines when the units are identical.
 */

const BASE: Record<string, { base: string; factor: number }> = {
  g: { base: 'g', factor: 1 },
  gr: { base: 'g', factor: 1 },
  gram: { base: 'g', factor: 1 },
  kg: { base: 'g', factor: 1000 },
  ml: { base: 'ml', factor: 1 },
  l: { base: 'ml', factor: 1000 },
  lit: { base: 'ml', factor: 1000 },
  'lít': { base: 'ml', factor: 1000 },
};

const norm = (unit: string | null) => (unit ?? '').trim().toLowerCase();

/**
 * How many `to` units one `from` unit is, or null if they cannot be compared.
 * Two empty units ("3" eggs and "2" eggs) count as the same unit.
 */
export function unitFactor(from: string | null, to: string | null): number | null {
  const a = norm(from);
  const b = norm(to);
  if (a === b) return 1;
  const ua = BASE[a];
  const ub = BASE[b];
  if (ua && ub && ua.base === ub.base) return ua.factor / ub.factor;
  return null;
}

/** `amount` (in `unit`) expressed in `target`, or null if the units do not compare. */
export function convert(amount: number, unit: string | null, target: string | null): number | null {
  const f = unitFactor(unit, target);
  return f == null ? null : amount * f;
}

/** Rounds away floating-point noise such as 0.30000000000000004. */
export const tidy = (n: number) => Math.round(n * 1000) / 1000;
