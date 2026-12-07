import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { listQueue, removeMutation, type QueuedMutation } from "@/lib/offlineQueue";
import { flushQueue } from "@/lib/syncEngine";
import { qk } from "./queryKeys";

export function useOnlineSync() {
  const [online, setOnline] = useState(navigator.onLine);
  const [items, setItems] = useState<QueuedMutation[]>([]);
  const [syncing, setSyncing] = useState(false);
  const qc = useQueryClient();

  const refreshPending = useCallback(async () => {
    setItems((await listQueue()).sort((a, b) => a.createdAt - b.createdAt));
  }, []);

  const sync = useCallback(async () => {
    if (!navigator.onLine) return;
    setSyncing(true);
    try {
      const touched = new Set<string>();
      await flushQueue((resource) => touched.add(resource));
      touched.forEach((r) => qc.invalidateQueries({ queryKey: qk[r as keyof typeof qk] ?? [r] }));
    } finally {
      setSyncing(false);
      await refreshPending();
    }
  }, [qc, refreshPending]);

  useEffect(() => {
    // Reads the IndexedDB queue (an external store) once on mount.
    // eslint-disable-next-line react/set-state-in-effect
    refreshPending();
    const onOnline = () => { setOnline(true); sync(); };
    const onOffline = () => setOnline(false);
    const onQueued = () => { refreshPending(); };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("offline-queue-changed", onQueued);
    const interval = window.setInterval(() => { if (navigator.onLine) sync(); }, 30000);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("offline-queue-changed", onQueued);
      window.clearInterval(interval);
    };
  }, [sync, refreshPending]);

  /** Drop a queued write the person no longer wants (e.g. one the server
   * keeps rejecting), then reload so the screen shows the server's data. */
  const discard = useCallback(async (id: string) => {
    const item = items.find((m) => m.id === id);
    await removeMutation(id);
    if (item) qc.invalidateQueries({ queryKey: qk[item.resource as keyof typeof qk] ?? [item.resource] });
    await refreshPending();
  }, [items, qc, refreshPending]);

  const failed = items.filter((m) => m.error).length;
  return { online, pending: items.length, failed, items, syncing, syncNow: sync, discard };
}
