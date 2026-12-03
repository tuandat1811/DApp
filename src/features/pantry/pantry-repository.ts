import { asc, eq, sql } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { getDb } from '@/db/client';
import { ingredients, pantryItems, type StorageLocation } from '@/db/schema';
import { findOrCreateIngredient } from '@/features/ingredients/ingredient-repository';
import type { DateKey } from '@/lib/date';

export const LOCATION_LABELS: Record<StorageLocation, string> = {
  fridge: 'Ngăn mát',
  freezer: 'Ngăn đá',
  pantry: 'Tủ bếp',
};

export type PantryInput = {
  name: string;
  quantity: number | null;
  unit: string | null;
  location: StorageLocation;
  expiresAt: DateKey | null;
  note: string | null;
};

/** Everything in storage with its ingredient name; soonest expiry first, no expiry last. */
export function usePantryItems() {
  return useLiveQuery(
    getDb()
      .select({
        id: pantryItems.id,
        ingredientId: pantryItems.ingredientId,
        name: ingredients.name,
        quantity: pantryItems.quantity,
        unit: pantryItems.unit,
        location: pantryItems.location,
        expiresAt: pantryItems.expiresAt,
        note: pantryItems.note,
      })
      .from(pantryItems)
      .innerJoin(ingredients, eq(pantryItems.ingredientId, ingredients.id))
      .orderBy(
        sql`${pantryItems.expiresAt} is null`,
        asc(pantryItems.expiresAt),
        asc(ingredients.name),
      ),
  );
}

export type PantryRow = ReturnType<typeof usePantryItems>['data'][number];

async function toValues(input: PantryInput) {
  const unit = input.unit?.trim() || null;
  return {
    ingredientId: await findOrCreateIngredient(input.name, unit),
    quantity: input.quantity,
    unit,
    location: input.location,
    expiresAt: input.expiresAt,
    note: input.note?.trim() || null,
  };
}

export async function addPantryItem(input: PantryInput) {
  await getDb().insert(pantryItems).values(await toValues(input));
}

export async function updatePantryItem(id: number, input: PantryInput) {
  await getDb().update(pantryItems).set(await toValues(input)).where(eq(pantryItems.id, id));
}

export async function deletePantryItem(id: number) {
  await getDb().delete(pantryItems).where(eq(pantryItems.id, id));
}
