import { and, asc, eq, inArray, sql } from 'drizzle-orm';

import { getDb } from '@/db/client';
import { ingredients, pantryItems, recipes, shoppingItems, type StorageLocation } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { findOrCreateIngredient } from '@/features/ingredients/ingredient-repository';
import { convert, tidy } from '@/lib/units';

const TABLES = ['shopping_items', 'recipes'] as const;

async function loadShoppingList() {
  return getDb()
    .select({
      id: shoppingItems.id,
      ingredientId: shoppingItems.ingredientId,
      // The ingredient's own name (Vietnamese), so it shows in the app's language like elsewhere.
      name: sql<string>`coalesce(${ingredients.name}, ${shoppingItems.name})`,
      quantity: shoppingItems.quantity,
      unit: shoppingItems.unit,
      checked: shoppingItems.checked,
      recipeId: shoppingItems.recipeId,
      recipeTitle: recipes.title,
    })
    .from(shoppingItems)
    .leftJoin(recipes, eq(shoppingItems.recipeId, recipes.id))
    .leftJoin(ingredients, eq(shoppingItems.ingredientId, ingredients.id))
    .orderBy(asc(shoppingItems.checked), asc(shoppingItems.createdAt), asc(shoppingItems.id));
}

export type ShoppingRow = Awaited<ReturnType<typeof loadShoppingList>>[number];

/** Still to buy first, then what is already in the basket. */
export function useShoppingList() {
  return useDbQuery(loadShoppingList, [], TABLES, [] as ShoppingRow[]);
}

/** Number of items still to buy, for badges and buttons. */
export function useShoppingCount() {
  return useDbQuery(
    async () => {
      const [row] = await getDb()
        .select({ n: sql<number>`count(*)` })
        .from(shoppingItems)
        .where(eq(shoppingItems.checked, false));
      return row?.n ?? 0;
    },
    [],
    ['shopping_items'],
    0,
  );
}

export type ShoppingInput = {
  name: string;
  quantity: number | null;
  unit: string | null;
  recipeId?: number | null;
};

/**
 * Adds an item, or tops up the same ingredient if it is already on the list and not yet bought:
 * "200 g thịt bò" + "0,3 kg thịt bò" → "500 g thịt bò". Returns true if a new row was added.
 */
export async function addShoppingItem(input: ShoppingInput): Promise<boolean> {
  const db = getDb();
  const name = input.name.trim();
  if (!name) return false;
  const unit = input.unit?.trim() || null;
  const ingredientId = await findOrCreateIngredient(name, unit);

  const [existing] = await db
    .select()
    .from(shoppingItems)
    .where(and(eq(shoppingItems.ingredientId, ingredientId), eq(shoppingItems.checked, false)))
    .limit(1);

  if (existing) {
    if (existing.quantity != null && input.quantity != null) {
      const extra = convert(input.quantity, unit, existing.unit);
      if (extra != null) {
        await db
          .update(shoppingItems)
          .set({ quantity: tidy(existing.quantity + extra) })
          .where(eq(shoppingItems.id, existing.id));
        return false;
      }
    } else if (existing.quantity == null && input.quantity != null) {
      // "Hành lá" was on the list without an amount; now we know how much.
      await db
        .update(shoppingItems)
        .set({ quantity: input.quantity, unit })
        .where(eq(shoppingItems.id, existing.id));
      return false;
    } else {
      return false;
    }
  }

  await db.insert(shoppingItems).values({
    ingredientId,
    name,
    quantity: input.quantity,
    unit,
    recipeId: input.recipeId ?? null,
  });
  return true;
}

export async function setShoppingChecked(id: number, checked: boolean) {
  await getDb().update(shoppingItems).set({ checked }).where(eq(shoppingItems.id, id));
}

export async function deleteShoppingItem(id: number) {
  await getDb().delete(shoppingItems).where(eq(shoppingItems.id, id));
}

/**
 * Everything ticked goes into storage (one new pantry row per item, no expiry date yet)
 * and leaves the list. Returns how many items were put away.
 */
export async function putCheckedAway(location: StorageLocation = 'fridge'): Promise<number> {
  const db = getDb();
  const bought = await db.select().from(shoppingItems).where(eq(shoppingItems.checked, true));
  if (bought.length === 0) return 0;
  const ingredientIds: number[] = [];
  for (const item of bought) {
    ingredientIds.push(item.ingredientId ?? (await findOrCreateIngredient(item.name, item.unit)));
  }
  // All or nothing: an item never ends up both in the fridge and still on the list.
  await db.transaction(async (tx) => {
    await tx.insert(pantryItems)
      .values(
        bought.map((item, i) => ({
          ingredientId: ingredientIds[i],
          quantity: item.quantity,
          unit: item.unit,
          location,
        })),
      )
      .run();
    await tx.delete(shoppingItems).where(
      inArray(
        shoppingItems.id,
        bought.map((item) => item.id),
      ),
    );
  });
  return bought.length;
}
