import * as api from "@/api";
import { listQueue, removeMutation, saveMutation, type QueuedMutation } from "./offlineQueue";
import { errorMessage } from "./errors";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Executor = (payload: any) => Promise<unknown>;

const executors: Record<string, Executor> = {
  "workers:create": api.createWorker,
  "workers:update": api.updateWorker,
  "workers:delete": (p) => api.deleteWorker(p.id),
  "trees:create": api.createTree,
  "trees:update": api.updateTree,
  "trees:delete": (p) => api.deleteTree(p.id),
  "careLogs:create": api.createCareLog,
  "careLogs:delete": (p) => api.deleteCareLog(p.id),
  "cycles:create": api.createCycle,
  "cycles:delete": (p) => api.deleteCycle(p.id),
  "events:create": api.createEvent,
  "events:delete": (p) => api.deleteEvent(p.id),
  "expenses:create": api.createExpense,
  "expenses:update": api.updateExpense,
  "expenses:delete": (p) => api.deleteExpense(p.id),
  "locations:create": api.createLocation,
  "locations:update": api.updateLocation,
  "locations:delete": (p) => api.deleteLocation(p.id),
  "customers:create": api.createCustomer,
  "customers:update": api.updateCustomer,
  "customers:delete": (p) => api.deleteCustomer(p.id),
  "sales:create": api.createSale,
  "sales:update": api.updateSale,
  "sales:delete": (p) => api.deleteSale(p.id),
  "workLogs:update": api.saveAttendanceDay, // a whole day of attendance
  "workLogs:delete": (p) => api.deleteWorkLog(p.id),
  "paidStamps:create": api.createPaidStamp, // photos travel in the queue as Blobs
};

function isNetworkError(err: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  const msg = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? err);
  return /fetch|network|Load failed|TIMEOUT|timed out/i.test(msg);
}
const code = (err: unknown) => (err as { code?: string })?.code;

/**
 * Replays queued offline mutations against Supabase, in the order they
 * were made.
 * - A network failure stops the run (everything stays queued, in order,
 *   for the next attempt).
 * - A create that already reached the server earlier (same id → unique
 *   violation 23505) counts as done, so nothing is saved twice.
 * - An update whose row no longer exists (PGRST116) is dropped.
 * - Any other rejection (e.g. no permission) is recorded on the item and
 *   the run carries on, so one bad write can't block everything after it.
 *   Failed items stay in the queue for the person to retry or discard.
 * Calls onFlushed(resource) for every resource that had something synced.
 */
// Only one replay at a time. The "back online" event, the 30-second timer
// and the sync button can all fire together; running in parallel sent
// every queued write (photos included) twice. A call made while a replay
// is running waits for it, then runs once more for anything queued since.
let running: Promise<void> | null = null;
let again = false;

export function flushQueue(onFlushed?: (resource: string) => void): Promise<void> {
  if (running) { again = true; return running; }
  running = (async () => {
    try {
      do { again = false; await flushOnce(onFlushed); } while (again);
    } finally { running = null; }
  })();
  return running;
}

async function flushOnce(onFlushed?: (resource: string) => void): Promise<void> {
  const items: QueuedMutation[] = (await listQueue()).sort((a, b) => a.createdAt - b.createdAt);
  for (const item of items) {
    const key = `${item.resource}:${item.action}`;
    const exec = executors[key];
    if (!exec) { await removeMutation(item.id); continue; }
    try {
      await exec(item.payload);
      await removeMutation(item.id);
      onFlushed?.(item.resource);
    } catch (err) {
      if (item.action === "create" && code(err) === "23505") { await removeMutation(item.id); onFlushed?.(item.resource); continue; }
      if (item.action === "update" && code(err) === "PGRST116") { await removeMutation(item.id); onFlushed?.(item.resource); continue; }
      if (isNetworkError(err)) break;
      console.error("offline sync rejected for", key, err);
      await saveMutation({ ...item, error: errorMessage(err), attempts: (item.attempts ?? 0) + 1 });
    }
  }
}
