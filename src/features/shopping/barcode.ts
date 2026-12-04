import { and, eq } from 'drizzle-orm';
import { Platform } from 'react-native';

import { getDb } from '@/db/client';
import { ingredients, productCodes, shoppingItems } from '@/db/schema';
import {
  findOrCreateIngredient,
  ingredientLabel,
} from '@/features/ingredients/ingredient-repository';
import { foldText } from '@/lib/text';

import type { ShoppingRow } from './shopping-repository';

/** Barcodes on packaged food: EAN in Vietnam and Europe, UPC on American imports. */
export const PRODUCT_BARCODES = ['ean13', 'ean8', 'upc_a', 'upc_e'] as const;

export type ScannedProduct = {
  code: string;
  /** The product's name, or null when neither this phone nor Open Food Facts knows the code. */
  name: string | null;
  /** The ingredient this code was matched to before, if it was, and its name. */
  ingredientId: number | null;
  ingredientName: string | null;
};

/** A code typed by hand: 8 to 14 digits, spaces allowed. Null when it cannot be a barcode. */
export function cleanCode(typed: string): string | null {
  const digits = typed.replace(/\s+/g, '');
  return /^\d{8,14}$/.test(digits) ? digits : null;
}

/** What a code is: remembered from an earlier scan first, else looked up online. */
export async function findProduct(code: string): Promise<ScannedProduct> {
  const [saved] = await getDb()
    .select({
      name: productCodes.name,
      ingredientId: productCodes.ingredientId,
      ingredientName: ingredients.name,
    })
    .from(productCodes)
    .innerJoin(ingredients, eq(productCodes.ingredientId, ingredients.id))
    .where(eq(productCodes.code, code))
    .limit(1);
  if (saved) return { code, ...saved };
  const name = await fetchProductName(code).catch(() => null);
  return { code, name, ingredientId: null, ingredientName: null };
}

const pick = (...values: unknown[]) =>
  values.find((v): v is string => typeof v === 'string' && v.trim() !== '')?.trim();

/** The product name from Open Food Facts (free, no key), with its brand when the name lacks it. */
async function fetchProductName(code: string): Promise<string | null> {
  const fields = 'product_name_vi,product_name,product_name_en,generic_name,brands';
  const url = `https://world.openfoodfacts.org/api/v2/product/${code}?fields=${fields}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      // Open Food Facts asks apps to name themselves; browsers do not allow setting it.
      headers: Platform.OS === 'web' ? undefined : { 'User-Agent': 'DApp/1.0' },
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (json?.status !== 1 || !json.product) return null;
    const p = json.product;
    const name = pick(p.product_name_vi, p.product_name, p.product_name_en, p.generic_name);
    if (!name) return null;
    const brand = pick(typeof p.brands === 'string' ? p.brands.split(',')[0] : undefined);
    return brand && !words(name).includes(words(brand)) ? `${name} (${brand})` : name;
  } finally {
    clearTimeout(timer);
  }
}

/** " sua tuoi vinamilk ": no accents or punctuation, padded so phrases match whole words. */
const words = (text: string) =>
  ` ${foldText(text)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()} `;

/**
 * The shopping item a product is: the ingredient it was matched to before, or else the item whose
 * name appears in the product's name ("Sữa tươi Vinamilk 1L" → "sữa tươi"), the longest winning.
 */
export function matchShoppingItem(product: ScannedProduct, items: ShoppingRow[]) {
  const open = items.filter((i) => !i.checked);
  if (product.ingredientId != null) {
    const known = open.find((i) => i.ingredientId === product.ingredientId);
    if (known) return known;
  }
  if (!product.name) return null;
  const text = words(product.name);
  let best: ShoppingRow | null = null;
  let bestLength = 0;
  for (const item of open) {
    for (const name of [item.name, ingredientLabel(item.name)]) {
      const phrase = words(name);
      if (phrase.trim() && text.includes(phrase) && phrase.length > bestLength) {
        best = item;
        bestLength = phrase.length;
      }
    }
  }
  return best;
}

/** Ties the code to the item's ingredient, so the next scan finds it without looking up. */
async function rememberCode(code: string, name: string, ingredientId: number) {
  await getDb()
    .insert(productCodes)
    .values({ code, name, ingredientId })
    .onConflictDoUpdate({ target: productCodes.code, set: { name, ingredientId } });
}

/** Ticks the item as bought and remembers which ingredient the code is. */
export async function markScannedBought(product: ScannedProduct, item: ShoppingRow) {
  await getDb().update(shoppingItems).set({ checked: true }).where(eq(shoppingItems.id, item.id));
  const ingredientId = item.ingredientId ?? (await findOrCreateIngredient(item.name, item.unit));
  await rememberCode(product.code, product.name ?? item.name, ingredientId);
}

/**
 * Something bought that was not on the list: it goes in the basket already ticked, so
 * "put in the fridge" takes it along. Returns the new row's id, for undo.
 */
export async function addScannedBought(product: ScannedProduct, name: string): Promise<number> {
  const trimmed = name.trim();
  const ingredientId = await findOrCreateIngredient(trimmed);
  const [row] = await getDb()
    .insert(shoppingItems)
    .values({ ingredientId, name: trimmed, checked: true })
    .returning({ id: shoppingItems.id });
  await rememberCode(product.code, product.name ?? trimmed, ingredientId);
  return row.id;
}

/** Undo for a scan: untick a list item, or remove one the scan added. */
export async function undoScan(itemId: number, added: boolean) {
  const db = getDb();
  if (added) await db.delete(shoppingItems).where(eq(shoppingItems.id, itemId));
  else
    await db
      .update(shoppingItems)
      .set({ checked: false })
      .where(and(eq(shoppingItems.id, itemId), eq(shoppingItems.checked, true)));
}
