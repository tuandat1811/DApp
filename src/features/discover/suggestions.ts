import { sql } from 'drizzle-orm';

import { allRows } from '@/db/client';
import { useDbQuery } from '@/db/use-db-query';
import { SOON_DAYS } from '@/features/pantry/expiry';
import { addDays, todayKey, type DateKey } from '@/lib/date';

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

async function loadSuggestions(today: DateKey) {
  const soon = addDays(today, SOON_DAYS);

  // One row per (recipe, ingredient), so an ingredient listed twice counts once.
  const rows = await allRows<{ id: number; title: string; total: number; have: number; expiring: number }>(sql`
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

  return { recipes };
}

export type Suggestions = Awaited<ReturnType<typeof loadSuggestions>>;

export function useSuggestions(today: DateKey = todayKey()) {
  return useDbQuery(() => loadSuggestions(today), [today], TABLES, {
    recipes: [],
  } as Suggestions);
}
