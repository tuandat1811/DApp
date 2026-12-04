/**
 * Splits a written ingredient line into quantity, unit, name and note:
 *   "200 g thịt bò (thái mỏng)" → { quantity: 200, unit: "g", name: "thịt bò", note: "thái mỏng" }
 *   "1 1/2 muỗng canh nước mắm" → { quantity: 1.5, unit: "muỗng canh", name: "nước mắm" }
 *   "Hành lá"                   → { quantity: null, unit: null, name: "Hành lá" }
 * Pure, no app imports, so it can be tested on its own.
 */

export type ParsedIngredient = {
  name: string;
  quantity: number | null;
  unit: string | null;
  note: string | null;
};

/** Longest first, so "muỗng canh" wins over "muỗng". Matched case-insensitively. */
const UNITS = [
  'muỗng cà phê', 'muỗng canh', 'thìa cà phê', 'thìa canh', 'tablespoons', 'tablespoon',
  'teaspoons', 'teaspoon', 'kilograms', 'kilogram', 'grams', 'gram', 'cups', 'cup', 'tbsp', 'tbs', 'tsp',
  'lít', 'lit', 'ml', 'kg', 'gr', 'g', 'l', 'oz', 'lb', 'lbs',
  'muỗng', 'thìa', 'quả', 'trái', 'củ', 'cái', 'con', 'chén', 'bát', 'gói', 'hộp', 'bó', 'nhánh',
  'tép', 'lát', 'miếng', 'cây', 'lon', 'chai', 'nắm',
  'cloves', 'clove', 'slices', 'slice', 'pinch', 'cans', 'can', 'pieces', 'piece',
  'ribs', 'rib', 'stalks', 'stalk', 'sprigs', 'sprig',
].sort((a, b) => b.length - a.length);

/** Units that English recipes put after the name: "3 garlic cloves", "2 celery stalks". */
const TRAILING_UNITS = new Set(['cloves', 'clove', 'stalks', 'stalk', 'sprigs', 'sprig', 'slices', 'slice']);

/** A price somewhere in a note, as budget recipe sites write them: "$0.99", "$6.21*". */
const PRICE = /\s*,?\s*[$€£]\s?\d+(?:[.,]\d+)?\**/g;

/** The note without prices; null if nothing else was in it. */
function cleanNote(note: string | null): string | null {
  if (!note) return null;
  return note.replace(PRICE, '').replace(/^[\s,]+|[\s,]+$/g, '') || null;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const UNIT_PATTERN = new RegExp(`^(${UNITS.map(escape).join('|')})(?=\\s|$|\\.)\\.?\\s*`, 'iu');

/** "1 1/2", "1½", "1/2", "1,5", "200", "½" at the start of the text. */
const QUANTITY_PATTERN = /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+\s*[½¼¾⅓⅔]|\d+(?:[.,]\d+)?|[½¼¾⅓⅔])\s*(?:-\s*\d+(?:[.,]\d+)?\s*)?/u;

/** " 1 nhánh" / " 300g" at the end of a line. */
const TRAILING_AMOUNT = new RegExp(
  `\\s((?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?)\\s*(?:${UNITS.map(escape).join('|')})?)\\s*$`,
  'iu',
);

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

function toNumber(text: string): number | null {
  const t = text.trim();
  if (FRACTIONS[t] != null) return FRACTIONS[t];
  const withFraction = t.match(/^(\d+)\s*([½¼¾⅓⅔])$/u);
  if (withFraction) return Number(withFraction[1]) + FRACTIONS[withFraction[2]];
  const mixed = t.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const frac = t.match(/^(\d+)\/(\d+)$/);
  if (frac) return Number(frac[2]) === 0 ? null : Number(frac[1]) / Number(frac[2]);
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/**
 * Reads "quantity unit" from the start of `text`; returns what is left as `rest`.
 * With `unitNeedsQuantity`, a unit is only taken after a number, so a name such as
 * "củ cải" keeps its first word.
 */
export function parseAmount(
  text: string,
  { unitNeedsQuantity = false } = {},
): { quantity: number | null; unit: string | null; rest: string } {
  let rest = text.trim();
  let quantity: number | null = null;
  let unit: string | null = null;

  const q = rest.match(QUANTITY_PATTERN);
  if (q) {
    quantity = toNumber(q[1]);
    rest = rest.slice(q[0].length);
  }
  const u = unitNeedsQuantity && quantity == null ? null : rest.match(UNIT_PATTERN);
  if (u) {
    unit = u[1].toLowerCase();
    rest = rest.slice(u[0].length);
  }
  return { quantity, unit, rest: rest.trim() };
}

export function parseIngredientLine(line: string): ParsedIngredient {
  let text = line.replace(/\s+/g, ' ').trim();
  let note: string | null = null;

  // "(thái mỏng)" or ", thái mỏng" at the end becomes the note.
  const paren = text.match(/\(([^)]*)\)\s*$/);
  if (paren) {
    note = paren[1].trim() || null;
    text = text.slice(0, paren.index).trim();
  } else {
    // ", " only: "1,5 kg" is a decimal comma, not a note.
    const comma = text.search(/,\s/);
    if (comma > 0) {
      note = text.slice(comma + 1).trim() || null;
      text = text.slice(0, comma).trim();
    }
  }

  note = cleanNote(note);

  const parsed = parseAmount(text, { unitNeedsQuantity: true });
  const { quantity } = parsed;
  let { unit, rest } = parsed;
  if (quantity == null) {
    // Name first, amount after: "gừng 1 nhánh", "thịt bò 300g".
    const trailing = text.match(TRAILING_AMOUNT);
    if (trailing) {
      const amount = parseAmount(trailing[1]);
      return { name: text.slice(0, trailing.index).trim(), quantity: amount.quantity, unit: amount.unit, note };
    }
  } else if (unit == null) {
    // "3 garlic cloves": the unit comes after the name.
    const words = rest.split(' ');
    const last = words[words.length - 1]?.toLowerCase();
    if (words.length > 1 && TRAILING_UNITS.has(last)) {
      unit = last;
      rest = words.slice(0, -1).join(' ');
    }
  }
  const name = rest.replace(/^(of|cái|của)\s+/i, '').trim();
  return { name: name || text, quantity, unit, note };
}
