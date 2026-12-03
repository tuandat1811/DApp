import { addDatabaseChangeListener } from 'expo-sqlite';
import { useEffect, useState, type DependencyList } from 'react';

/**
 * Runs `load` and re-runs it whenever any of `tables` changes.
 * Unlike Drizzle's useLiveQuery, which only watches the query's main table, this suits
 * results built from several tables (e.g. a recipe plus what is in the fridge).
 */
export function useDbQuery<T>(
  load: () => Promise<T>,
  deps: DependencyList,
  tables: readonly string[],
  initial: T,
) {
  const [data, setData] = useState<T>(initial);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let active = true;
    const run = () =>
      load().then(
        (result) => active && setData(result),
        (err: Error) => active && setError(err),
      );
    run();
    const subscription = addDatabaseChangeListener(({ tableName }) => {
      if (tables.includes(tableName)) run();
    });
    return () => {
      active = false;
      subscription.remove();
    };
    // The caller's deps decide when `load` changes, as with useMemo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, error };
}
