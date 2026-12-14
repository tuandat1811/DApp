/**
 * What sync copies between this device's SQLite and Supabase, table by table.
 *
 * Kept free of imports so `scripts/generate-sync-sql.mjs` can read it with plain Node and write
 * both the SQLite triggers migration and the Supabase SQL from the same list.
 */

/** How a column is stored in Postgres; SQLite keeps its own types. */
export type ColumnKind =
  | 'text'
  | 'real'
  | 'integer'
  /** 0/1 in SQLite, boolean in Postgres. */
  | 'boolean'
  /** A local id in SQLite; the pointed-to row's uid (uuid) in Postgres. */
  | 'ref';

export type SyncColumn = {
  name: string;
  kind: ColumnKind;
  /** For `ref` columns: the table pointed at. */
  to?: SyncTableName;
  /** For `ref` columns: the row cannot exist without it. */
  required?: boolean;
};

export type SyncTable = {
  name: SyncTableName;
  /** Every synced column except `id` and `uid`. Local-only columns (todos.alarm_id) are left out. */
  columns: SyncColumn[];
  /**
   * A column that is unique per person, e.g. an ingredient's name. Two devices that each made
   * "trứng gà" end up with one row: the second adopts the first one's uid.
   */
  naturalKey?: string;
};

export type SyncTableName =
  | 'ingredients'
  | 'recipes'
  | 'todos'
  | 'pantry_items'
  | 'recipe_ingredients'
  | 'recipe_steps'
  | 'shopping_items'
  | 'product_codes';

const text = (name: string): SyncColumn => ({ name, kind: 'text' });
const real = (name: string): SyncColumn => ({ name, kind: 'real' });
const integer = (name: string): SyncColumn => ({ name, kind: 'integer' });
const boolean = (name: string): SyncColumn => ({ name, kind: 'boolean' });
const ref = (name: string, to: SyncTableName, required: boolean): SyncColumn => ({
  name,
  kind: 'ref',
  to,
  required,
});

/** In sync order: every table comes after the tables it points to. */
export const SYNC_TABLES: SyncTable[] = [
  {
    name: 'ingredients',
    columns: [text('name'), text('aliases'), text('default_unit'), text('category'), integer('created_at')],
    naturalKey: 'name',
  },
  {
    name: 'recipes',
    columns: [
      text('title'),
      text('description'),
      integer('servings'),
      integer('prep_minutes'),
      integer('cook_minutes'),
      text('image_uri'),
      text('source'),
      text('source_url'),
      text('external_id'),
      boolean('favorite'),
      integer('created_at'),
      integer('updated_at'),
    ],
  },
  {
    name: 'todos',
    columns: [
      text('title'),
      text('note'),
      text('due_date'),
      boolean('done'),
      integer('done_at'),
      text('remind_time'),
      text('repeat'),
      ref('next_id', 'todos', false),
      integer('created_at'),
    ],
  },
  {
    name: 'pantry_items',
    columns: [
      ref('ingredient_id', 'ingredients', true),
      real('quantity'),
      text('unit'),
      text('location'),
      text('expires_at'),
      text('note'),
      integer('created_at'),
    ],
  },
  {
    name: 'recipe_ingredients',
    columns: [
      ref('recipe_id', 'recipes', true),
      ref('ingredient_id', 'ingredients', true),
      real('quantity'),
      text('unit'),
      text('note'),
      boolean('optional'),
      integer('sort_order'),
    ],
  },
  {
    name: 'recipe_steps',
    columns: [ref('recipe_id', 'recipes', true), integer('sort_order'), text('text'), integer('timer_seconds')],
  },
  {
    name: 'shopping_items',
    columns: [
      ref('ingredient_id', 'ingredients', false),
      text('name'),
      real('quantity'),
      text('unit'),
      boolean('checked'),
      ref('recipe_id', 'recipes', false),
      integer('created_at'),
    ],
  },
  {
    name: 'product_codes',
    columns: [text('code'), text('name'), ref('ingredient_id', 'ingredients', true), integer('created_at')],
    naturalKey: 'code',
  },
];

export const SYNC_TABLE_NAMES: readonly SyncTableName[] = SYNC_TABLES.map((t) => t.name);
