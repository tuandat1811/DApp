import { asc, eq, inArray, sql } from 'drizzle-orm';

import { getDb } from '@/db/client';
import { pantryItems } from '@/db/schema';
import { formatQuantity } from '@/lib/number';
import { convert, tidy } from '@/lib/units';

import type { RecipeDetail } from './recipe-repository';

/** What "Đã nấu" does to one ingredient in storage. */
export type CookedAction = 'subtract' | 'all' | 'keep';

export type DeductionPlan = {
  ingredientId: number;
  name: string;
  /** The recipe's amount ("200 g"), or '' when it gives none. */
  need: string;
  /** What is in storage now ("500 g", "10 quả + 6 quả"), or null when the amounts are unknown. */
  have: string | null;
  /** Set when the amounts can be subtracted; what would be left ("300 g", or null if nothing). */
  remaining: string | null;
  canSubtract: boolean;
  action: CookedAction;
  /** Internal: recipe amount and unit, for applying the plan. */
  quantity: number | null;
  unit: string | null;
};

type StoredItem = { id: number; quantity: number | null; unit: string | null };

/** Stored amount of one ingredient in the recipe's unit, or null if it cannot be totalled. */
function totalIn(items: StoredItem[], unit: string | null): number | null {
  let total = 0;
  for (const item of items) {
    if (item.quantity == null) return null;
    const converted = convert(item.quantity, item.unit, unit);
    if (converted == null) return null;
    total += converted;
  }
  return total;
}

async function storedByIngredient(ids: number[]) {
  const rows = await getDb()
    .select({
      id: pantryItems.id,
      ingredientId: pantryItems.ingredientId,
      quantity: pantryItems.quantity,
      unit: pantryItems.unit,
    })
    .from(pantryItems)
    .where(inArray(pantryItems.ingredientId, ids))
    // Use up what expires first.
    .orderBy(sql`${pantryItems.expiresAt} is null`, asc(pantryItems.expiresAt), asc(pantryItems.id));
  const map = new Map<number, StoredItem[]>();
  for (const r of rows) {
    const list = map.get(r.ingredientId) ?? [];
    list.push(r);
    map.set(r.ingredientId, list);
  }
  return map;
}

type RecipeLine = RecipeDetail['ingredients'][number];

/**
 * One line per ingredient. A recipe can list the same ingredient twice ("butter" for the sauce
 * and for the pan); planning them separately would subtract from the same stored items twice
 * from one stale snapshot. Amounts are added when the units allow it, otherwise left unknown.
 */
function mergeByIngredient(lines: RecipeLine[]): RecipeLine[] {
  const merged = new Map<number, RecipeLine>();
  for (const line of lines) {
    const prev = merged.get(line.ingredientId);
    if (!prev) {
      merged.set(line.ingredientId, { ...line });
      continue;
    }
    const extra = line.quantity == null ? null : convert(line.quantity, line.unit, prev.unit);
    prev.quantity = prev.quantity == null || extra == null ? null : tidy(prev.quantity + extra);
  }
  return [...merged.values()];
}

/**
 * For each ingredient of the recipe that is in storage, a suggested change after cooking:
 * subtract the recipe's amount when the units allow it (all of it if that empties storage),
 * otherwise leave it alone and let the person choose.
 */
export async function planDeductions(recipe: RecipeDetail): Promise<DeductionPlan[]> {
  const used = mergeByIngredient(recipe.ingredients.filter((i) => i.inPantry));
  if (used.length === 0) return [];
  const stored = await storedByIngredient(used.map((i) => i.ingredientId));

  return used.map((ing) => {
    const items = stored.get(ing.ingredientId) ?? [];
    const total = ing.quantity == null ? null : totalIn(items, ing.unit);
    const canSubtract = ing.quantity != null && total != null;
    const left = canSubtract ? tidy(total! - ing.quantity!) : null;

    const haveParts = items.map((i) => formatQuantity(i.quantity, i.unit)).filter(Boolean);
    return {
      ingredientId: ing.ingredientId,
      name: ing.name,
      need: formatQuantity(ing.quantity, ing.unit),
      have: haveParts.length === items.length && haveParts.length > 0 ? haveParts.join(' + ') : null,
      remaining: left != null && left > 0 ? formatQuantity(left, ing.unit) : null,
      canSubtract,
      action: canSubtract ? (left! > 0 ? 'subtract' : 'all') : 'keep',
      quantity: ing.quantity,
      unit: ing.unit,
    };
  });
}

/** Applies the chosen actions to storage, all or nothing. Returns how many ingredients changed. */
export async function applyDeductions(plans: DeductionPlan[]): Promise<number> {
  const active = plans.filter((p) => p.action !== 'keep');
  if (active.length === 0) return 0;
  const stored = await storedByIngredient(active.map((p) => p.ingredientId));
  // Synchronous driver: the transaction body uses .run().
  getDb().transaction((db) => applyAll(db, active, stored));
  return active.length;
}

type Tx = Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0];

function applyAll(db: Tx, active: DeductionPlan[], stored: Map<number, StoredItem[]>) {
  for (const plan of active) {
    const items = stored.get(plan.ingredientId) ?? [];
    if (plan.action === 'all' || plan.quantity == null) {
      if (items.length > 0) {
        db.delete(pantryItems).where(inArray(pantryItems.id, items.map((i) => i.id))).run();
      }
      continue;
    }

    // Take from the soonest-expiring item first, then the next.
    let need = plan.quantity;
    for (const item of items) {
      if (need <= 0) break;
      if (item.quantity == null) continue;
      const available = convert(item.quantity, item.unit, plan.unit);
      if (available == null) continue;
      const take = Math.min(available, need);
      need = tidy(need - take);
      const left = tidy(item.quantity - (convert(take, plan.unit, item.unit) ?? 0));
      if (left <= 0) {
        db.delete(pantryItems).where(eq(pantryItems.id, item.id)).run();
      } else {
        db.update(pantryItems).set({ quantity: left }).where(eq(pantryItems.id, item.id)).run();
      }
    }
  }
}
