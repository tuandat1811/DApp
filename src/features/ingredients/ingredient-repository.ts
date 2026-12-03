import { asc, eq, like, or, sql } from 'drizzle-orm';

import { getDb } from '@/db/client';
import { ingredients, type Ingredient } from '@/db/schema';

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
export async function findOrCreateIngredient(name: string, defaultUnit?: string | null) {
  const existing = await findIngredient(name);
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
