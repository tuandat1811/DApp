import Storage from 'expo-sqlite/kv-store';
import { useEffect } from 'react';
import { create } from 'zustand';

/**
 * The ticks on a recipe's ingredient list, per ingredient id. Only ticks the user set are
 * kept: an ingredient without one is ticked when it is in the fridge. Kept between visits, so a
 * list ticked off at the market is still ticked at home.
 */
type Checks = Record<number, boolean>;

const useChecks = create<Record<number, Checks>>(() => ({}));
const loaded = new Set<number>();
const EMPTY: Checks = {};

const keyFor = (recipeId: number) => `recipeChecks:${recipeId}`;

function load(recipeId: number) {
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

function save(recipeId: number, checks: Checks) {
  useChecks.setState((all) => ({ ...all, [recipeId]: checks }));
  const write = Object.keys(checks).length
    ? Storage.setItemAsync(keyFor(recipeId), JSON.stringify(checks))
    : Storage.removeItemAsync(keyFor(recipeId));
  write.catch(() => {});
}

export function useIngredientChecks(recipeId: number): Checks {
  useEffect(() => load(recipeId), [recipeId]);
  return useChecks((all) => all[recipeId]) ?? EMPTY;
}

export function setIngredientChecked(recipeId: number, ingredientId: number, checked: boolean) {
  save(recipeId, { ...useChecks.getState()[recipeId], [ingredientId]: checked });
}

/** Back to only what the fridge says. */
export function clearIngredientChecks(recipeId: number) {
  loaded.add(recipeId);
  save(recipeId, {});
}
