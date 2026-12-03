import type { Href } from 'expo-router';

/**
 * The recipe list (src/app/recipes/index.tsx) is served at "/recipes".
 * The typed-routes generator in this SDK lists it as "/recipes/index", which at runtime
 * would match the detail route "[id]" instead. So the real path is declared once here.
 */
export const RECIPES_HOME = '/recipes' as Href;
