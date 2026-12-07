/** One shared empty array for `query.data ?? NONE`, so memoised values
 * that depend on it don't recompute on every render while loading.
 * Typed never[] so `T[] | never[]` still reads as T[]. Never mutate it. */
export const NONE: never[] = [];
