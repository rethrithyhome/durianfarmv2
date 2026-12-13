import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "@/api";
import type { NewPaidStamp, PaidStamp } from "@/api";
import { qk } from "./queryKeys";
import { runOrQueue } from "./useOfflineMutation";

export function usePaidStamps(enabled = true) {
  return useQuery({ queryKey: qk.paidStamps, queryFn: api.listPaidStamps, enabled });
}

/** Saves a stamped batch; with no connection it waits in the offline
 * queue (photos included) and uploads when the phone is back online. */
export function useCreatePaidStamp() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: async (p: NewPaidStamp) => {
      let queued = false;
      const saved = await runOrQueue<PaidStamp | null>("paidStamps", "create", p, () => api.createPaidStamp(p), () => { queued = true; return null; }, 60_000);
      return { saved, queued };
    },
    onSuccess: ({ saved }) => {
      if (saved) qc.setQueryData<PaidStamp[]>(qk.paidStamps, (prev) => prev ? [saved, ...prev.filter((x) => x.id !== saved.id)] : prev);
      else qc.invalidateQueries({ queryKey: qk.paidStamps });
    },
  });
}

export function useDeletePaidStamp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (s: PaidStamp) => api.deletePaidStamp(s),
    onSuccess: (_r, s) => qc.setQueryData<PaidStamp[]>(qk.paidStamps, (prev) => prev?.filter((x) => x.id !== s.id)),
  });
}
