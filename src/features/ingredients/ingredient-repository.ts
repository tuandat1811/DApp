import { asc, eq, like, or, sql } from 'drizzle-orm';

import { getDb } from '@/db/client';
import { ingredients, type Ingredient } from '@/db/schema';
import { toEnglishIngredient, toVietnameseIngredient } from '@/features/discover/ingredient-dictionary';
import { getLocale } from '@/i18n';

/**
 * Canonical form used for every ingredient name and alias: trimmed, single spaces, lowercase.
 * Done in JS because SQLite's lower() only handles ASCII, not Vietnamese letters.
 */
export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** "trứng gà" → "Trứng gà", for display. */
export function displayName(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/**
 * An ingredient name as shown in the app's language: "trứng gà" → "Trứng gà", or "Egg" in
 * English when the dictionary knows it. Names are stored in Vietnamese so they match across
 * the fridge, recipes and shopping list; `findOrCreateIngredient` maps English back.
 */
export function ingredientLabel(name: string): string {
  if (getLocale() === 'en') {
    const english = toEnglishIngredient(name);
    if (english) return english;
  }
  return displayName(name);
}

const aliasEquals = (value: string) =>
  sql`exists (select 1 from json_each(${ingredients.aliases}) where value = ${value})`;

const aliasLike = (pattern: string) =>
  sql`exists (select 1 from json_each(${ingredients.aliases}) where value like ${pattern})`;

/** Finds an ingredient by its name or one of its aliases. */
export async function findIngredient(name: string): Promise<Ingredient | undefined> {
  const n = normalizeName(name);
  if (!n) return undefined;
  const [row] = await getDb()
    .select()
    .from(ingredients)
    .where(or(eq(ingredients.name, n), aliasEquals(n)))
    .limit(1);
  return row;
}

/** Returns the id of the matching ingredient, creating it first if it is new. */
export async function findOrCreateIngredient(typedName: string, defaultUnit?: string | null) {
  // "Eggs" typed in English is the same ingredient as "trứng gà".
  const name = toVietnameseIngredient(typedName);
  const existing = (await findIngredient(name)) ?? (name !== typedName ? await findIngredient(typedName) : undefined);
  if (existing) return existing.id;
  const [created] = await getDb()
    .insert(ingredients)
    .values({ name: normalizeName(name), defaultUnit: defaultUnit || null })
    .returning({ id: ingredients.id });
  return created.id;
}

/** Ingredients whose name or alias contains `query`, for autocomplete. */
export async function searchIngredients(query: string, limit = 6): Promise<Ingredient[]> {
  const n = normalizeName(query);
  if (!n) return [];
  const pattern = `%${n}%`;
  return getDb()
    .select()
    .from(ingredients)
    .where(or(like(ingredients.name, pattern), aliasLike(pattern)))
    .orderBy(asc(sql`instr(${ingredients.name}, ${n})`), asc(ingredients.name))
    .limit(limit);
}
