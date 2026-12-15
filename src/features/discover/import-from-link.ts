import { Platform } from 'react-native';

import type { RecipeInput } from '@/features/recipes/recipe-repository';
import { getT } from '@/i18n';

import { toVietnameseIngredient } from './ingredient-dictionary';
import { parseRecipePage, type ImportedRecipe } from './recipe-page';

/**
 * The site would not hand the page to the app (an error status such as Cloudflare's 403, or
 * no answer). On the phone the page can still be opened in the in-app browser instead.
 */
export class PageBlockedError extends Error {
  constructor(
    message: string,
    readonly url: string,
  ) {
    super(message);
  }
}

/** The link as it is stored on an imported recipe ("https://Site.com/x " → "https://site.com/x"); '' if invalid. */
export function normalizeLink(link: string): string {
  try {
    return new URL(link.trim()).toString();
  } catch {
    return '';
  }
}

/** Downloads a recipe page and reads its recipe data. Throws an Error with a message for people. */
export async function fetchRecipeFromLink(link: string): Promise<{ recipe: ImportedRecipe; url: string }> {
  const t = getT().discover.errors;
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    throw new Error(t.invalidLink);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error(t.httpOnly);
  }

  if (Platform.OS === 'web') return fetchThroughServer(url);

  let html: string;
  try {
    const res = await fetch(url.toString(), { headers: { Accept: 'text/html' } });
    if (!res.ok) {
      throw new PageBlockedError(t.httpStatus(res.status), url.toString());
    }
    html = await res.text();
  } catch (err) {
    if (err instanceof PageBlockedError) throw err;
    throw new PageBlockedError(t.network, url.toString());
  }

  const recipe = parseRecipePage(html);
  if (!recipe) {
    throw new Error(t.noRecipeData);
  }
  return { recipe, url: url.toString() };
}

/**
 * The web app: a browser may not read another site's page, so the app's own server
 * (src/app/api/recipe+api.ts) downloads it and sends back the recipe.
 */
async function fetchThroughServer(url: URL): Promise<{ recipe: ImportedRecipe; url: string }> {
  const t = getT().discover.errors;
  let res: Response;
  try {
    res = await fetch(`/api/recipe?url=${encodeURIComponent(url.toString())}`);
  } catch {
    throw new Error(t.network);
  }
  const body = (await res.json().catch(() => null)) as
    | { recipe: ImportedRecipe; url: string }
    | { error: string; status?: number }
    | null;
  if (body && 'recipe' in body) return body;
  switch (body?.error) {
    case 'invalidLink':
      throw new Error(t.invalidLink);
    case 'httpOnly':
      throw new Error(t.httpOnly);
    case 'noRecipeData':
      throw new Error(t.noRecipeData);
    case 'blocked':
      throw new PageBlockedError(t.webBlocked, url.toString());
    default:
      throw new Error(t.network);
  }
}

export function importedToRecipeInput(recipe: ImportedRecipe, url: string): RecipeInput {
  return {
    title: recipe.title,
    description: recipe.description,
    servings: recipe.servings,
    prepMinutes: recipe.prepMinutes,
    cookMinutes: recipe.cookMinutes,
    // English names become Vietnamese where the dictionary knows them, to match the fridge.
    ingredients: recipe.ingredients.map((i) => ({
      ...i,
      name: toVietnameseIngredient(i.name),
      optional: false,
    })),
    steps: recipe.steps,
    origin: { source: 'url', externalId: null, sourceUrl: url, imageUri: recipe.imageUrl },
  };
}
