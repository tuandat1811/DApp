import { sql } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

const id = () => integer('id').primaryKey({ autoIncrement: true });
/**
 * The row's id on every device and in Supabase. Local `id`s differ from device to device, so
 * sync matches rows by this. A trigger fills it in when a row is inserted without one.
 */
const uid = () => text('uid');
const createdAt = () =>
  integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`);

/**
 * Canonical ingredient list shared by the fridge, recipes and shopping list.
 * Matching "what's in the fridge" against recipes relies on everything pointing here,
 * so "trứng", "trứng gà" and "egg" should all resolve to one row via `aliases`.
 */
export const ingredients = sqliteTable(
  'ingredients',
  {
    id: id(),
    uid: uid(),
    /** Canonical name, stored lowercase, e.g. "trứng gà". */
    name: text('name').notNull(),
    /** Other names this ingredient goes by, e.g. ["trứng", "egg"]. */
    aliases: text('aliases', { mode: 'json' }).$type<string[]>().notNull().default(sql`'[]'`),
    /** Unit used when none is given, e.g. "g", "ml", "quả". */
    defaultUnit: text('default_unit'),
    category: text('category'),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('ingredients_name_unique').on(t.name)],
);

export const REPEATS = ['daily', 'weekly', 'monthly'] as const;
export type Repeat = (typeof REPEATS)[number];

/** Daily to-do items. `dueDate` is a local calendar day, "YYYY-MM-DD". */
export const todos = sqliteTable(
  'todos',
  {
    id: id(),
    uid: uid(),
    title: text('title').notNull(),
    note: text('note'),
    dueDate: text('due_date').notNull(),
    done: integer('done', { mode: 'boolean' }).notNull().default(false),
    doneAt: integer('done_at', { mode: 'timestamp_ms' }),
    /** Reminder time on the due day, "HH:MM" local; null for no reminder. Moves with the day. */
    remindTime: text('remind_time'),
    /** The phone notification scheduled for the reminder, so it can be cancelled. */
    alarmId: text('alarm_id'),
    /** Comes back every day, week or month: ticking it off adds the next one. */
    repeat: text('repeat', { enum: REPEATS }),
    /**
     * The next one that ticking this off added, so un-ticking can take it back.
     * Not a foreign key: a backup restores rows in any order.
     */
    nextId: integer('next_id'),
    createdAt: createdAt(),
  },
  (t) => [index('todos_due_date_idx').on(t.dueDate)],
);

export const STORAGE_LOCATIONS = ['fridge', 'freezer', 'pantry'] as const;
export type StorageLocation = (typeof STORAGE_LOCATIONS)[number];

/** What is currently in the fridge, freezer or pantry. */
export const pantryItems = sqliteTable(
  'pantry_items',
  {
    id: id(),
    uid: uid(),
    ingredientId: integer('ingredient_id')
      .notNull()
      .references(() => ingredients.id, { onDelete: 'cascade' }),
    quantity: real('quantity'),
    unit: text('unit'),
    location: text('location', { enum: STORAGE_LOCATIONS }).notNull().default('fridge'),
    /** Local calendar day, "YYYY-MM-DD". */
    expiresAt: text('expires_at'),
    note: text('note'),
    createdAt: createdAt(),
  },
  (t) => [
    index('pantry_items_ingredient_idx').on(t.ingredientId),
    index('pantry_items_expires_idx').on(t.expiresAt),
  ],
);

export const RECIPE_SOURCES = ['user', 'api', 'url'] as const;
export type RecipeSource = (typeof RECIPE_SOURCES)[number];

export const recipes = sqliteTable(
  'recipes',
  {
    id: id(),
    uid: uid(),
    title: text('title').notNull(),
    description: text('description'),
    servings: integer('servings'),
    prepMinutes: integer('prep_minutes'),
    cookMinutes: integer('cook_minutes'),
    imageUri: text('image_uri'),
    source: text('source', { enum: RECIPE_SOURCES }).notNull().default('user'),
    /** Link the recipe was imported from, if any. */
    sourceUrl: text('source_url'),
    /** Id on the external API (e.g. Spoonacular), so a saved recipe is not saved twice. */
    externalId: text('external_id'),
    favorite: integer('favorite', { mode: 'boolean' }).notNull().default(false),
    createdAt: createdAt(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (t) => [index('recipes_external_idx').on(t.source, t.externalId)],
);

export const recipeIngredients = sqliteTable(
  'recipe_ingredients',
  {
    id: id(),
    uid: uid(),
    recipeId: integer('recipe_id')
      .notNull()
      .references(() => recipes.id, { onDelete: 'cascade' }),
    ingredientId: integer('ingredient_id')
      .notNull()
      .references(() => ingredients.id, { onDelete: 'restrict' }),
    quantity: real('quantity'),
    unit: text('unit'),
    /** Free text such as "thái mỏng" or "tuỳ khẩu vị". */
    note: text('note'),
    optional: integer('optional', { mode: 'boolean' }).notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (t) => [
    index('recipe_ingredients_recipe_idx').on(t.recipeId),
    index('recipe_ingredients_ingredient_idx').on(t.ingredientId),
  ],
);

export const recipeSteps = sqliteTable(
  'recipe_steps',
  {
    id: id(),
    uid: uid(),
    recipeId: integer('recipe_id')
      .notNull()
      .references(() => recipes.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').notNull(),
    text: text('text').notNull(),
    /** Optional timer for cooking mode. */
    timerSeconds: integer('timer_seconds'),
  },
  (t) => [index('recipe_steps_recipe_idx').on(t.recipeId)],
);

/** Shopping list; items can come from a recipe's missing ingredients or be typed in. */
export const shoppingItems = sqliteTable('shopping_items', {
  id: id(),
  uid: uid(),
  ingredientId: integer('ingredient_id').references(() => ingredients.id, {
    onDelete: 'set null',
  }),
  name: text('name').notNull(),
  quantity: real('quantity'),
  unit: text('unit'),
  checked: integer('checked', { mode: 'boolean' }).notNull().default(false),
  recipeId: integer('recipe_id').references(() => recipes.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
});

/**
 * Barcodes scanned before, and the ingredient each one turned out to be, so a second scan of the
 * same product ticks the right shopping item at once, even offline.
 */
export const productCodes = sqliteTable(
  'product_codes',
  {
    id: id(),
    uid: uid(),
    /** EAN/UPC digits as scanned. */
    code: text('code').notNull(),
    /** The product's own name, e.g. "Sữa tươi Vinamilk 1L". */
    name: text('name').notNull(),
    ingredientId: integer('ingredient_id')
      .notNull()
      .references(() => ingredients.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('product_codes_code_idx').on(t.code)],
);

export type Todo = typeof todos.$inferSelect;
export type NewTodo = typeof todos.$inferInsert;
export type Ingredient = typeof ingredients.$inferSelect;
export type PantryItem = typeof pantryItems.$inferSelect;
export type Recipe = typeof recipes.$inferSelect;
export type RecipeIngredient = typeof recipeIngredients.$inferSelect;
export type RecipeStep = typeof recipeSteps.$inferSelect;
export type ProductCode = typeof productCodes.$inferSelect;
export type ShoppingItem = typeof shoppingItems.$inferSelect;
