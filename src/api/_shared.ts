import type { PostgrestSingleResponse, PostgrestResponse } from "@supabase/supabase-js";

export function must<T>(res: PostgrestSingleResponse<T> | PostgrestResponse<T>): T {
  if (res.error) throw res.error;
  return res.data as T;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Inserts use the id generated on the phone (when it's a real UUID), so
 * replaying a write after a dropped connection can't create a duplicate:
 * the second insert hits the same primary key instead of a new row. */
export function withClientId<R extends object>(row: R, id: string | undefined | null): R & { id?: string } {
  return id && UUID_RE.test(id) ? { ...row, id } : row;
}
