/**
 * Reads a recipe from a web page's schema.org "Recipe" data (JSON-LD), which most
 * recipe sites embed for search engines. Pure, no app imports, so it can be tested on its own.
 */

import { parseIngredientLine, type ParsedIngredient } from './ingredient-line';

export type ImportedRecipe = {
  title: string;
  description: string | null;
  servings: number | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  imageUrl: string | null;
  ingredients: ParsedIngredient[];
  steps: string[];
};

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };

const isObject = (v: Json | undefined): v is JsonObject =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const asArray = (v: Json | undefined): Json[] => (v == null ? [] : Array.isArray(v) ? v : [v]);

const text = (v: Json | undefined): string | null => {
  if (typeof v === 'string') return decodeEntities(v).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() || null;
  if (typeof v === 'number') return String(v);
  return null;
};

/** Accented letters by HTML name (&uacute;, &ecirc;, &atilde; …), built from combining marks. */
const ACCENTS: Record<string, string> = {
  acute: '́',
  grave: '̀',
  circ: '̂',
  tilde: '̃',
  uml: '̈',
};

function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([aeiouyAEIOUY])(acute|grave|circ|tilde|uml);/g, (_, letter: string, mark: string) =>
      (letter + ACCENTS[mark]).normalize('NFC'),
    )
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

/** ISO 8601 duration ("PT1H30M") → minutes. */
export function durationToMinutes(v: Json | undefined): number | null {
  if (typeof v !== 'string') return null;
  const m = v.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i);
  if (!m) return null;
  const minutes = Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
  return minutes > 0 ? minutes : null;
}

/** "4", "4 người", ["4", "4 servings"] → 4. */
function servingsFrom(v: Json | undefined): number | null {
  for (const item of asArray(v)) {
    const m = String(item ?? '').match(/\d+/);
    if (m) return Number(m[0]);
  }
  return null;
}

function imageFrom(v: Json | undefined): string | null {
  for (const item of asArray(v)) {
    if (typeof item === 'string') return item;
    if (isObject(item) && typeof item.url === 'string') return item.url;
  }
  return null;
}

/** Instructions can be text, a list of text, HowToStep objects or HowToSection groups. */
function stepsFrom(v: Json | undefined): string[] {
  const out: string[] = [];
  for (const item of asArray(v)) {
    if (typeof item === 'string') {
      // A single block of text: one step per line.
      out.push(...decodeEntities(item).split(/\r?\n|<br\s*\/?>/i).map((s) => text(s) ?? '').filter(Boolean));
    } else if (isObject(item)) {
      if (item.itemListElement) out.push(...stepsFrom(item.itemListElement));
      else {
        const t = text(item.text) ?? text(item.name);
        if (t) out.push(t);
      }
    }
  }
  return out;
}

const isRecipe = (o: JsonObject) => asArray(o['@type']).some((t) => t === 'Recipe');

/** Finds the Recipe object anywhere in the JSON-LD (top level, arrays, @graph). */
function findRecipe(node: Json): JsonObject | null {
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findRecipe(item);
      if (found) return found;
    }
    return null;
  }
  if (!isObject(node)) return null;
  if (isRecipe(node)) return node;
  if (node['@graph']) return findRecipe(node['@graph']);
  return null;
}

/** JSON.parse, retried once without raw line breaks/tabs, which some sites leave inside strings. */
function parseLenient(body: string): Json | undefined {
  try {
    return JSON.parse(body);
  } catch {
    try {
      return JSON.parse(body.replace(/[\u0000-\u001f]+/g, ' '));
    } catch {
      return undefined;
    }
  }
}

/** Returns null when the page has no recipe data. */
export function parseRecipePage(html: string): ImportedRecipe | null {
  const scripts = html.matchAll(
    /<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  );
  for (const [, body] of scripts) {
    const data = parseLenient(body.trim());
    if (data === undefined) continue;
    const recipe = findRecipe(data);
    if (!recipe) continue;

    const title = text(recipe.name);
    if (!title) continue;

    return {
      title,
      description: text(recipe.description),
      servings: servingsFrom(recipe.recipeYield),
      prepMinutes: durationToMinutes(recipe.prepTime),
      cookMinutes: durationToMinutes(recipe.cookTime),
      imageUrl: imageFrom(recipe.image),
      ingredients: asArray(recipe.recipeIngredient)
        .map((line) => text(line))
        .filter((line): line is string => !!line)
        .map(parseIngredientLine)
        .filter((i) => i.name),
      steps: stepsFrom(recipe.recipeInstructions),
    };
  }
  return null;
}
