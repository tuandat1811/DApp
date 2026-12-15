import { sql } from 'drizzle-orm';

import { allRows } from '@/db/client';
import { useDbQuery } from '@/db/use-db-query';
import { SOON_DAYS } from '@/features/pantry/expiry';
import type { RequiredIngredient } from '@/features/recipes/recipe-repository';
import { addDays, todayKey, type DateKey } from '@/lib/date';

const TABLES = ['recipes', 'recipe_ingredients', 'ingredients', 'pantry_items'] as const;

/** A saved recipe with what Discover needs to rank it against the fridge. */
export type RecipeNeeds = {
  id: number;
  title: string;
  /** Required (not optional) ingredients, each once, and whether storage has it. */
  required: RequiredIngredient[];
  /** Required ingredients whose stored item expires within SOON_DAYS (not yet expired). */
  expiring: number[];
};

async function loadSuggestions(today: DateKey) {
  const soon = addDays(today, SOON_DAYS);

  // One row per (recipe, ingredient), so an ingredient listed twice counts once.
  const rows = await allRows<{ id: number; title: string; ingredientId: number; inPantry: number; expiring: number }>(sql`
    select r.id, r.title, ri.ingredient_id as ingredientId,
      exists (select 1 from pantry_items p where p.ingredient_id = ri.ingredient_id) as inPantry,
      exists (select 1 from pantry_items p where p.ingredient_id = ri.ingredient_id
        and p.expires_at between ${today} and ${soon}) as expiring
    from recipes r
    join (select distinct recipe_id, ingredient_id from recipe_ingredients where optional = 0) ri
      on ri.recipe_id = r.id`);

  const byRecipe = new Map<number, RecipeNeeds>();
  for (const row of rows) {
    let recipe = byRecipe.get(row.id);
    if (!recipe) {
      recipe = { id: row.id, title: row.title, required: [], expiring: [] };
      byRecipe.set(row.id, recipe);
    }
    recipe.required.push({ ingredientId: row.ingredientId, inPantry: Boolean(row.inPantry) });
    if (row.expiring) recipe.expiring.push(row.ingredientId);
  }
  return { recipes: [...byRecipe.values()] };
}

export type Suggestions = Awaited<ReturnType<typeof loadSuggestions>>;

export function useSuggestions(today: DateKey = todayKey()) {
  return useDbQuery(() => loadSuggestions(today), [today], TABLES, {
    recipes: [],
  } as Suggestions);
}
