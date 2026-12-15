/**
 * Turns the text read from a photo of a recipe (a cookbook page, a screenshot) into a draft:
 * title, servings, ingredient lines and steps. OCR text is messy, so this only sorts lines into
 * place; the person checks everything in the editor before saving.
 * Pure, no app imports, so it can be tested on its own.
 */
import { parseIngredientLine, type ParsedIngredient } from '../discover/ingredient-line';

export type RecipeDraft = {
  title: string;
  servings: number | null;
  ingredients: ParsedIngredient[];
  steps: string[];
  /** Lines that fit nowhere, kept so nothing read is lost. */
  extra: string;
};

/** Lowercase, no accents: OCR often drops or mangles Vietnamese marks. */
const fold = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().trim();

const INGREDIENT_HEADING = /^(nguyen lieu|thanh phan|chuan bi|ingredients?)\b[^a-z0-9]*([0-9].*)?$/;
const STEP_HEADING =
  /^(cach lam|cach nau|cac buoc|thuc hien|huong dan|che bien|so che|cach che bien|directions|method|instructions|steps|preparation)\b[^a-z0-9]*$/;

/** "Bước 1:", "1.", "2)", "B1 -": a numbered step's own marker. */
const STEP_NUMBER = /^(?:buoc|step|b)?\s*\d{1,2}\s*[.):\-–]\s*/i;
/** Bullets in front of a line. */
const BULLET = /^[-–•*·▪●○◦+]\s*/;

/** "Khẩu phần: 4 người", "cho 2 người ăn", "Serves 4". */
function findServings(lines: string[]): number | null {
  for (const line of lines) {
    const f = fold(line);
    const m =
      f.match(/(\d{1,2})\s*(nguoi|phan|suat|servings?|people)\b/) ??
      f.match(/\b(?:serves|khau phan|for)\s*:?\s*(\d{1,2})\b/);
    if (m) return Number(m[1]);
  }
  return null;
}

/** Splits the recognised text blocks into clean, non-empty lines. */
function toLines(blocks: string[]): string[] {
  return blocks
    .flatMap((b) => b.split(/\r?\n/))
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 0);
}

/** Joins wrapped lines back into steps: a new step starts at a number or a bullet. */
function toSteps(lines: string[]): string[] {
  const steps: string[] = [];
  for (const raw of lines) {
    const numbered = STEP_NUMBER.test(fold(raw)) || BULLET.test(raw);
    const text = raw
      .replace(BULLET, '')
      .replace(/^(?:bước|buoc|step|b)?\s*\d{1,2}\s*[.):\-–]\s*/i, '');
    if (!text) continue;
    if (numbered || steps.length === 0) steps.push(text);
    else steps[steps.length - 1] += ` ${text}`;
  }
  return steps;
}

export function recipeFromText(blocks: string[]): RecipeDraft {
  const lines = toLines(blocks);
  const folded = lines.map(fold);
  const ingredientsAt = folded.findIndex((l) => INGREDIENT_HEADING.test(l));
  const stepsAt = folded.findIndex((l, i) => i > ingredientsAt && STEP_HEADING.test(l));
  const servings = findServings(lines);

  // The title is the first line above the ingredients that is not a heading or a number line.
  const headEnd = ingredientsAt >= 0 ? ingredientsAt : stepsAt >= 0 ? stepsAt : lines.length;
  const head = lines.slice(0, headEnd);
  const titleIndex = head.findIndex((l) => l.length <= 80 && /\p{L}/u.test(l));
  const title = titleIndex >= 0 ? head[titleIndex] : '';
  // The servings line is already read into `servings`.
  const extraHead = head.filter((l, i) => i !== titleIndex && findServings([l]) == null);

  if (ingredientsAt < 0 && stepsAt < 0) {
    // No headings found: lines that start with an amount look like ingredients, the rest is kept.
    const rest = lines.filter((_, i) => i !== titleIndex);
    const ingredients = rest
      .filter((l) => /^[-•*·]?\s*\d/.test(l) && !STEP_NUMBER.test(fold(l)))
      .map((l) => parseIngredientLine(l.replace(BULLET, '')));
    const others = rest.filter((l) => !(/^[-•*·]?\s*\d/.test(l) && !STEP_NUMBER.test(fold(l))));
    return { title, servings, ingredients, steps: toSteps(others), extra: '' };
  }

  const ingredientLines =
    ingredientsAt >= 0 ? lines.slice(ingredientsAt + 1, stepsAt >= 0 ? stepsAt : undefined) : [];
  const stepLines = stepsAt >= 0 ? lines.slice(stepsAt + 1) : [];

  const ingredients = toIngredients(ingredientLines);

  return { title, servings, ingredients, steps: toSteps(stepLines), extra: extraHead.join('\n') };
}

/** Ingredient lines (bullets allowed) into ingredients; a servings line is skipped. */
function toIngredients(lines: string[]): ParsedIngredient[] {
  return (
    lines
      // "* 150g bơ", "- 2 quả trứng", "1) 200g thịt": the list marker is not part of the line.
      .map((l) => l.replace(BULLET, '').replace(/^\d{1,2}[.)]\s+(?=\S)/, '').trim())
      // A "4 người" line under the heading is the servings, not an ingredient.
      .filter((l) => l && !/^\d{1,2}\s*(nguoi|phan|suat)\b/.test(fold(l)))
      // "Hành tím, tỏi, ớt" with no amounts is several ingredients on one line.
      .flatMap((l) => (/\d/.test(l) ? [l] : l.split(/\s*[,;]\s*/)))
      .map(parseIngredientLine)
      .filter((i) => i.name.trim().length > 0)
  );
}

/**
 * A pasted ingredient list, one per line, into ingredients:
 *   "* 150g Bánh quy\n* 40ml Nước" → [{ quantity: 150, unit: "g", name: "Bánh quy" }, …]
 * Empty lines, bullets and a "Nguyên liệu:" heading line are dropped.
 */
export function ingredientsFromText(text: string): ParsedIngredient[] {
  const lines = toLines([text]).filter((l) => !INGREDIENT_HEADING.test(fold(l.replace(BULLET, ''))));
  return toIngredients(lines);
}
