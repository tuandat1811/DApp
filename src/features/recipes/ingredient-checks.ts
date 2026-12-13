import Storage from 'expo-sqlite/kv-store';
import { useEffect } from 'react';
import { create } from 'zustand';

/**
 * The ticks on an ingredient list: a saved recipe (by its id, ticks per ingredient id) or a meal
 * from Discover ("meal-<id>", ticks per ingredient name). Only ticks the user set are
 * kept: an ingredient without one is ticked when it is in the fridge. Kept between visits, so a
 * list ticked off at the market is still ticked at home.
 */
type Checks = Record<string, boolean>;
/** A recipe id, or "meal-<id>" for a meal not saved yet. */
export type ListKey = number | string;

const useChecks = create<Record<string, Checks>>(() => ({}));
const loaded = new Set<ListKey>();
const EMPTY: Checks = {};

const keyFor = (recipeId: ListKey) => `recipeChecks:${recipeId}`;

function load(recipeId: ListKey) {
  if (loaded.has(recipeId)) return;
  loaded.add(recipeId);
  Storage.getItemAsync(keyFor(recipeId))
    .then((raw) => {
      if (!raw) return;
      const saved = JSON.parse(raw) as Checks;
      // A tick made while it was loading wins.
      useChecks.setState((all) => ({ ...all, [recipeId]: { ...saved, ...all[recipeId] } }));
    })
    .catch(() => {});
}

function save(recipeId: ListKey, checks: Checks) {
  useChecks.setState((all) => ({ ...all, [recipeId]: checks }));
  const write = Object.keys(checks).length
    ? Storage.setItemAsync(keyFor(recipeId), JSON.stringify(checks))
    : Storage.removeItemAsync(keyFor(recipeId));
  write.catch(() => {});
}

export function useIngredientChecks(recipeId: ListKey): Checks {
  useEffect(() => load(recipeId), [recipeId]);
  return useChecks((all) => all[recipeId]) ?? EMPTY;
}

/** Ticks of several lists at once (e.g. the recipe list), keyed by list. */
export function useAllIngredientChecks(recipeIds: ListKey[]): Record<string, Checks> {
  const key = recipeIds.join(',');
  useEffect(() => {
    for (const id of key ? key.split(',') : []) load(/^\d+$/.test(id) ? Number(id) : id);
  }, [key]);
  return useChecks((all) => all);
}

/**
 * How many of these ingredients are still missing: a tick set by hand wins, otherwise an
 * ingredient counts as there when it is in the fridge.
 */
export function countMissing(required: { ingredientId: number; inPantry: boolean }[], checks: Checks = EMPTY) {
  return required.filter((i) => !(checks[i.ingredientId] ?? i.inPantry)).length;
}

export function setIngredientChecked(recipeId: ListKey, ingredient: number | string, checked: boolean) {
  save(recipeId, { ...useChecks.getState()[recipeId], [ingredient]: checked });
}

/** Back to only what the fridge says. */
export function clearIngredientChecks(recipeId: ListKey) {
  loaded.add(recipeId);
  save(recipeId, {});
}

/** Every recipe's ticks, e.g. when a backup replaces the recipes. */
export async function clearAllIngredientChecks() {
  useChecks.setState({}, true);
  const keys = await Storage.getAllKeysAsync().catch(() => [] as string[]);
  await Promise.all(keys.filter((k) => k.startsWith('recipeChecks:')).map((k) => Storage.removeItemAsync(k)));
  loaded.clear();
}
