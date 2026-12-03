import type { RecipeInput } from '@/features/recipes/recipe-repository';
import { getT } from '@/i18n';

import { toVietnameseIngredient } from './ingredient-dictionary';
import { parseAmount } from './ingredient-line';

/** TheMealDB: free recipe API, no account needed ("1" is its public test key). English content. */
const BASE = 'https://www.themealdb.com/api/json/v1/1';

export type MealSummary = { id: string; name: string; thumb: string };

export type MealDetail = MealSummary & {
  category: string | null;
  area: string | null;
  sourceUrl: string | null;
  /** English name as TheMealDB writes it, plus its free-text amount ("1 1/4 cup"). */
  ingredients: { name: string; measure: string }[];
  steps: string[];
};

type RawMeal = Record<string, string | null>;

async function get(path: string): Promise<{ meals: RawMeal[] | null }> {
  const res = await fetch(BASE + path);
  if (!res.ok) throw new Error(getT().discover.errors.mealDb(res.status));
  return res.json();
}

const toSummary = (m: RawMeal): MealSummary => ({
  id: m.idMeal ?? '',
  name: m.strMeal ?? '',
  thumb: m.strMealThumb ?? '',
});

/** Meals that use one ingredient, by its TheMealDB name ("Chicken Breast"). */
export async function mealsByIngredient(ingredient: string): Promise<MealSummary[]> {
  const data = await get(`/filter.php?i=${encodeURIComponent(ingredient.replace(/ /g, '_'))}`);
  return (data.meals ?? []).map(toSummary);
}

/** Meals whose name contains `query` (English). */
export async function searchMeals(query: string): Promise<MealSummary[]> {
  const data = await get(`/search.php?s=${encodeURIComponent(query.trim())}`);
  return (data.meals ?? []).map(toSummary);
}

export async function getMeal(id: string): Promise<MealDetail | null> {
  const data = await get(`/lookup.php?i=${encodeURIComponent(id)}`);
  const m = data.meals?.[0];
  if (!m) return null;

  const ingredients: MealDetail['ingredients'] = [];
  for (let i = 1; i <= 20; i++) {
    const name = m[`strIngredient${i}`]?.trim();
    if (name) ingredients.push({ name, measure: m[`strMeasure${i}`]?.trim() ?? '' });
  }

  const steps = (m.strInstructions ?? '')
    .split(/\r?\n/)
    .map((s) => s.replace(/^\s*(step\s*\d+[:.]?|\d+[.)])\s*/i, '').trim())
    .filter((s) => s.length > 0);

  return {
    ...toSummary(m),
    category: m.strCategory || null,
    area: m.strArea || m.strCountry || null,
    sourceUrl: m.strSource || null,
    ingredients,
    steps,
  };
}

/** A TheMealDB meal as a recipe for the book; ingredient names become Vietnamese where known. */
export function mealToRecipeInput(meal: MealDetail): RecipeInput {
  return {
    title: meal.name,
    description: [meal.category, meal.area].filter(Boolean).join(' · ') || null,
    servings: null,
    prepMinutes: null,
    cookMinutes: null,
    ingredients: meal.ingredients.map(({ name, measure }) => {
      const amount = parseAmount(measure);
      return {
        name: toVietnameseIngredient(name),
        quantity: amount.quantity,
        unit: amount.unit,
        // "to taste", "chopped", or the whole measure when it could not be split.
        note: amount.rest || null,
        optional: false,
      };
    }),
    steps: meal.steps,
    origin: { source: 'api', externalId: meal.id, sourceUrl: meal.sourceUrl, imageUri: meal.thumb || null },
  };
}
