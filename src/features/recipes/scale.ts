import type { RecipeDetail } from './recipe-repository';

/** Kept readable after scaling: 333.33 g → 333 g, 13.33 → 13.3, 0.666 → 0.67. */
function roundAmount(n: number): number {
  if (n >= 100) return Math.round(n);
  if (n >= 10) return Math.round(n * 10) / 10;
  return Math.round(n * 100) / 100;
}

/**
 * The recipe for a different number of servings: every amount is multiplied by `factor`. Used
 * for the list, the shopping list, cooking mode and "Đã nấu", so they all agree.
 */
export function scaleRecipe(recipe: RecipeDetail, factor: number): RecipeDetail {
  if (factor === 1 || !(factor > 0)) return recipe;
  return {
    ...recipe,
    servings: recipe.servings ? roundAmount(recipe.servings * factor) : recipe.servings,
    ingredients: recipe.ingredients.map((i) => ({
      ...i,
      quantity: i.quantity == null ? null : roundAmount(i.quantity * factor),
    })),
  };
}

/** Choices for the servings stepper: 1–50 people, or ×½ to ×10 when the recipe gives none. */
export const MIN_SERVINGS = 1;
export const MAX_SERVINGS = 50;
export const MULTIPLIERS = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10];
