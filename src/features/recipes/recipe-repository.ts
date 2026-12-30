import { and, asc, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm';

import { getDb } from '@/db/client';
import { ingredients, recipeIngredients, recipes, recipeSteps, type RecipeSource } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { findOrCreateIngredient } from '@/features/ingredients/ingredient-repository';

import { clearIngredientChecks } from './ingredient-checks';

/** Tables a recipe view depends on; "what's in the fridge" included. */
const RECIPE_TABLES = [
  'recipes',
  'recipe_ingredients',
  'recipe_steps',
  'ingredients',
  'pantry_items',
] as const;

// ---------- list ----------

async function loadRecipeSummaries() {
  const db = getDb();
  const rows = await db
    .select({
      id: recipes.id,
      title: recipes.title,
      description: recipes.description,
      servings: recipes.servings,
      prepMinutes: recipes.prepMinutes,
      cookMinutes: recipes.cookMinutes,
      favorite: recipes.favorite,
      // Outer columns are written out with their table name on purpose: in a single-table
      // select Drizzle renders ${recipes.id} as a bare "id", which inside the subquery
      // would mean ri.id instead of the recipe's id.
      /** Required (non-optional) ingredients. */
      // Counted per ingredient: a recipe may list the same one twice.
      ingredientCount: sql<number>`(
        select count(distinct ri.ingredient_id) from recipe_ingredients ri
        where ri.recipe_id = "recipes"."id" and ri.optional = 0)`,
    })
    .from(recipes)
    .orderBy(desc(recipes.favorite), desc(recipes.updatedAt));

  // Each recipe's required ingredients, so the list can apply the ticks made on the recipe.
  const lines = await db
    .selectDistinct({
      recipeId: recipeIngredients.recipeId,
      ingredientId: recipeIngredients.ingredientId,
      inPantry: sql<number>`exists (
        select 1 from pantry_items p where p.ingredient_id = "recipe_ingredients"."ingredient_id")`,
    })
    .from(recipeIngredients)
    .where(eq(recipeIngredients.optional, false));
  const required = new Map<number, RequiredIngredient[]>();
  for (const l of lines) {
    const list = required.get(l.recipeId) ?? [];
    list.push({ ingredientId: l.ingredientId, inPantry: Boolean(l.inPantry) });
    required.set(l.recipeId, list);
  }
  return rows.map((r) => ({ ...r, required: required.get(r.id) ?? [] }));
}

export type RequiredIngredient = { ingredientId: number; inPantry: boolean };

export type RecipeSummary = Awaited<ReturnType<typeof loadRecipeSummaries>>[number];

export function useRecipeSummaries() {
  return useDbQuery(loadRecipeSummaries, [], RECIPE_TABLES, [] as RecipeSummary[]);
}

/**
 * Header photos by recipe id. Apart from the summaries, because a photo from the phone is kept
 * in the database itself: it should not be read again each time the fridge changes.
 */
export function useRecipePhotos() {
  return useDbQuery(
    async () => {
      const rows = await getDb()
        .select({ id: recipes.id, imageUri: recipes.imageUri })
        .from(recipes)
        .where(isNotNull(recipes.imageUri));
      return Object.fromEntries(rows.map((r) => [r.id, r.imageUri]));
    },
    [],
    ['recipes'],
    {} as Record<number, string | null | undefined>,
  );
}

// ---------- detail ----------

export async function loadRecipe(id: number) {
  const db = getDb();
  const [recipe] = await db.select().from(recipes).where(eq(recipes.id, id));
  if (!recipe) return null;

  const items = await db
    .select({
      id: recipeIngredients.id,
      ingredientId: recipeIngredients.ingredientId,
      name: ingredients.name,
      quantity: recipeIngredients.quantity,
      unit: recipeIngredients.unit,
      note: recipeIngredients.note,
      optional: recipeIngredients.optional,
      inPantry: sql<number>`exists (
        select 1 from pantry_items p where p.ingredient_id = "recipe_ingredients"."ingredient_id")`,
    })
    .from(recipeIngredients)
    .innerJoin(ingredients, eq(recipeIngredients.ingredientId, ingredients.id))
    .where(eq(recipeIngredients.recipeId, id))
    .orderBy(asc(recipeIngredients.sortOrder));

  const steps = await db
    .select()
    .from(recipeSteps)
    .where(eq(recipeSteps.recipeId, id))
    .orderBy(asc(recipeSteps.sortOrder));

  return {
    ...recipe,
    ingredients: items.map((i) => ({ ...i, inPantry: Boolean(i.inPantry) })),
    steps,
  };
}

export type RecipeDetail = NonNullable<Awaited<ReturnType<typeof loadRecipe>>>;

/** `undefined` while loading, `null` if the recipe does not exist (e.g. just deleted). */
export function useRecipe(id: number) {
  return useDbQuery(
    () => loadRecipe(id),
    [id],
    RECIPE_TABLES,
    undefined as RecipeDetail | null | undefined,
  );
}

// ---------- writes ----------

export type RecipeInput = {
  title: string;
  description: string | null;
  servings: number | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  ingredients: {
    name: string;
    quantity: number | null;
    unit: string | null;
    note: string | null;
    optional: boolean;
  }[];
  steps: string[];
  /** The header photo: a link or a data URI; null removes it. Left out: kept as it is. */
  imageUri?: string | null;
  /** Where an imported recipe came from. Only stored when the recipe is created. */
  origin?: {
    source: RecipeSource;
    externalId: string | null;
    sourceUrl: string | null;
    imageUri: string | null;
  };
};

/** Id of a recipe already saved from an external source, e.g. a TheMealDB meal, or null. */
export async function findSavedRecipe(source: RecipeSource, externalId: string): Promise<number | null> {
  const [row] = await getDb()
    .select({ id: recipes.id })
    .from(recipes)
    .where(and(eq(recipes.source, source), eq(recipes.externalId, externalId)))
    .limit(1);
  return row?.id ?? null;
}

/** Id of a recipe already imported from one of these links, or null. */
export async function findImportedRecipe(urls: string[]): Promise<number | null> {
  const links = [...new Set(urls.filter(Boolean))];
  if (links.length === 0) return null;
  const [row] = await getDb()
    .select({ id: recipes.id })
    .from(recipes)
    .where(and(eq(recipes.source, 'url'), inArray(recipes.sourceUrl, links)))
    .limit(1);
  return row?.id ?? null;
}

const trimOrNull =(s: string | null) => s?.trim() || null;

/**
 * Creates the recipe when `id` is null, otherwise replaces it. Returns its id.
 * All or nothing: if a write fails, the recipe stays as it was (never without its ingredients).
 */
export async function saveRecipe(id: number | null, input: RecipeInput): Promise<number> {
  const db = getDb();

  // Resolve ingredient names first, so the writes below can run in one transaction.
  const ingredientIds: number[] = [];
  for (const item of input.ingredients) {
    ingredientIds.push(await findOrCreateIngredient(item.name, trimOrNull(item.unit)));
  }

  const values = {
    title: input.title.trim(),
    description: trimOrNull(input.description),
    servings: input.servings,
    prepMinutes: input.prepMinutes,
    cookMinutes: input.cookMinutes,
    updatedAt: new Date(),
    ...(input.imageUri !== undefined && { imageUri: input.imageUri }),
  };

  return db.transaction(async (tx) => {
    let recipeId: number;
    if (id == null) {
      const [created] = await tx
        .insert(recipes)
        .values({ ...input.origin, ...values })
        .returning({ id: recipes.id });
      recipeId = created.id;
    } else {
      recipeId = id;
      await tx.update(recipes).set(values).where(eq(recipes.id, id));
      await tx.delete(recipeIngredients).where(eq(recipeIngredients.recipeId, id));
      await tx.delete(recipeSteps).where(eq(recipeSteps.recipeId, id));
    }

    if (input.ingredients.length > 0) {
      await tx.insert(recipeIngredients)
        .values(
          input.ingredients.map((item, i) => ({
            recipeId,
            ingredientId: ingredientIds[i],
            quantity: item.quantity,
            unit: trimOrNull(item.unit),
            note: trimOrNull(item.note),
            optional: item.optional,
            sortOrder: i,
          })),
        )
        .run();
    }
    if (input.steps.length > 0) {
      await tx.insert(recipeSteps)
        .values(input.steps.map((text, i) => ({ recipeId, sortOrder: i, text: text.trim() })))
        .run();
    }
    return recipeId;
  });
}

export async function setFavorite(id: number, favorite: boolean) {
  await getDb().update(recipes).set({ favorite }).where(eq(recipes.id, id));
}

/** Ingredients and steps go with it (ON DELETE CASCADE). */
export async function deleteRecipe(id: number) {
  await getDb().delete(recipes).where(eq(recipes.id, id));
  clearIngredientChecks(id);
}
