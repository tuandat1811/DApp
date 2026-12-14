import { addDatabaseChangeListener } from 'expo-sqlite';
import { useEffect, useState, type DependencyList } from 'react';

/**
 * A Drizzle query's rows, loaded again whenever the database changes. Stands in for
 * drizzle-orm/expo-sqlite's useLiveQuery, which only works with that (synchronous) driver.
 * Pass in `deps` whatever the query is built from, as with useMemo.
 */
export function useLiveQuery<T extends unknown[]>(query: PromiseLike<T>, deps: DependencyList = []) {
  const [data, setData] = useState<T>([] as unknown as T);
  const [error, setError] = useState<Error | undefined>(undefined);

  useEffect(() => {
    let active = true;
    // Only the newest load may set the data: a slow early one must not overwrite it.
    let ticket = 0;
    const run = () => {
      const mine = ++ticket;
      // The query from the render that last changed deps, as Drizzle's own hook does.
      Promise.resolve(query).then(
        (rows) => {
          if (active && mine === ticket) {
            setData(rows);
            setError(undefined);
          }
        },
        (err: Error) => active && mine === ticket && setError(err),
      );
    };
    run();
    const subscription = addDatabaseChangeListener(run);
    return () => {
      active = false;
      subscription.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, error };
}
