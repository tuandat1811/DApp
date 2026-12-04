import { sql } from 'drizzle-orm';

import { getDb } from '@/db/client';
import { useDbQuery } from '@/db/use-db-query';
import { SOON_DAYS } from '@/features/pantry/expiry';
import { addDays, todayKey, type DateKey } from '@/lib/date';

import { toMealDbIngredient } from './ingredient-dictionary';

const TABLES = ['recipes', 'recipe_ingredients', 'ingredients', 'pantry_items'] as const;

export type CookableRecipe = {
  id: number;
  title: string;
  /** Required ingredients. */
  total: number;
  /** Required ingredients not in storage. */
  missing: number;
  /** Required ingredients whose stored item expires within SOON_DAYS (not yet expired). */
  usesExpiring: number;
};

export type PantryIngredient = {
  /** Vietnamese name as stored. */
  name: string;
  /** TheMealDB's name for it. */
  mealDbName: string;
  expiringSoon: boolean;
};

async function loadSuggestions(today: DateKey) {
  const db = getDb();
  const soon = addDays(today, SOON_DAYS);

  // One row per (recipe, ingredient), so an ingredient listed twice counts once.
  const rows = await db.all<{ id: number; title: string; total: number; have: number; expiring: number }>(sql`
    select r.id, r.title,
      count(*) as total,
      sum(exists (select 1 from pantry_items p where p.ingredient_id = ri.ingredient_id)) as have,
      sum(exists (select 1 from pantry_items p where p.ingredient_id = ri.ingredient_id
        and p.expires_at between ${today} and ${soon})) as expiring
    from recipes r
    join (select distinct recipe_id, ingredient_id from recipe_ingredients where optional = 0) ri
      on ri.recipe_id = r.id
    group by r.id
    having have > 0`);

  // Fewest missing first; among equals, the one that rescues more expiring food.
  const recipes: CookableRecipe[] = rows
    .map((r) => ({
      id: r.id,
      title: r.title,
      total: r.total,
      missing: r.total - r.have,
      usesExpiring: r.expiring ?? 0,
    }))
    .sort(
      (a, b) =>
        a.missing - b.missing ||
        b.usesExpiring - a.usesExpiring ||
        a.missing / a.total - b.missing / b.total,
    );

  // What is in storage, soonest expiry first; expired items are left out.
  const stored = await db.all<{ name: string; expires: string | null }>(sql`
    select i.name, min(p.expires_at) as expires
    from pantry_items p join ingredients i on i.id = p.ingredient_id
    where p.expires_at is null or p.expires_at >= ${today}
    group by i.id
    order by expires is null, expires, i.name`);

  const seen = new Set<string>();
  const ingredients: PantryIngredient[] = [];
  for (const s of stored) {
    const mealDbName = toMealDbIngredient(s.name);
    if (!mealDbName || seen.has(mealDbName)) continue;
    seen.add(mealDbName);
    ingredients.push({ name: s.name, mealDbName, expiringSoon: !!s.expires && s.expires <= soon });
  }

  return { recipes, ingredients };
}

export type Suggestions = Awaited<ReturnType<typeof loadSuggestions>>;

export function useSuggestions(today: DateKey = todayKey()) {
  return useDbQuery(() => loadSuggestions(today), [today], TABLES, {
    recipes: [],
    ingredients: [],
  } as Suggestions);
}

/** Lowercased names of everything in storage, to mark an online recipe's ingredients. */
export function useStoredIngredientNames() {
  return useDbQuery(
    async () => {
      const rows = await getDb().all<{ name: string; aliases: string | null }>(sql`
        select i.name, i.aliases from ingredients i
        where exists (select 1 from pantry_items p where p.ingredient_id = i.id)`);
      const names = new Set<string>();
      for (const r of rows) {
        names.add(r.name);
        try {
          for (const a of JSON.parse(r.aliases ?? '[]') as string[]) names.add(a);
        } catch {
          // ignore malformed aliases
        }
      }
      return names;
    },
    [],
    ['ingredients', 'pantry_items'],
    new Set<string>(),
  );
}
