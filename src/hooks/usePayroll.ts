import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "@/api";
import type { PayrollPayment, WorkLog } from "@/types/domain";
import { useDeleteResource, runOrQueue } from "./useOfflineMutation";
import type { DayEntry } from "@/api";
import { qk } from "./queryKeys";

export function useWorkLogs(enabled: boolean) {
  return useQuery({ queryKey: qk.workLogs, queryFn: () => api.listWorkLogs(), enabled });
}

/** Saving hours is an upsert keyed on (worker, date), so recording the
 * same day again corrects the entry rather than duplicating it. */
export function useSaveWorkLog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (l: Partial<WorkLog>) => api.saveWorkLog(l),
    onSuccess: (saved) => {
      qc.setQueryData<WorkLog[]>(qk.workLogs, (prev) => {
        const rest = (prev ?? []).filter((x) => !(x.workerId === saved.workerId && x.date === saved.date));
        return [saved, ...rest];
      });
    },
  });
}
/**
 * Saves a whole day of attendance in one request. Offline (or on a
 * timeout) the day is queued on the phone and synced later; the screen
 * shows it as saved straight away. Returns whether it was queued.
 */
export function useSaveAttendanceDay() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: async (p: { date: string; entries: DayEntry[] }) => {
      let queued = false;
      const saved = await runOrQueue("workLogs", "update", p, () => api.saveAttendanceDay(p), () => { queued = true; return null; });
      return { saved, queued, p };
    },
    onSuccess: ({ saved, p }) => {
      qc.setQueryData<WorkLog[]>(qk.workLogs, (prev) => {
        const list = prev ?? [];
        const byWorker = new Map(list.filter((l) => l.date === p.date).map((l) => [l.workerId, l]));
        const fresh: WorkLog[] = saved ?? p.entries.map((e) => {
          const old = byWorker.get(e.workerId);
          // A paid day keeps its amount (the server does the same).
          if (old?.paymentId) return old;
          return { id: old?.id ?? `pending-${p.date}-${e.workerId}`, workerId: e.workerId, date: p.date, hours: 0, dayAmount: e.amount, note: old?.note ?? null, paymentId: null };
        });
        const touched = new Set(fresh.map((l) => l.workerId));
        return [...fresh, ...list.filter((l) => !(l.date === p.date && touched.has(l.workerId)))];
      });
    },
  });
}

/** Sets team and/or full-day pay for several workers (owner/manager). */
export function useSetWorkersAttendanceInfo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ids, patch }: { ids: string[]; patch: { team?: string | null; defaultDayAmount?: number | null } }) => api.setWorkersAttendanceInfo(ids, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.workers }),
  });
}

export function useDeleteWorkLog() {
  return useDeleteResource("workLogs", qk.workLogs, api.deleteWorkLog);
}

export function usePayrollPayments(enabled: boolean) {
  return useQuery({ queryKey: qk.payroll, queryFn: () => api.listPayrollPayments(), enabled });
}
export function useCreatePayrollPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ payment, workLogIds }: { payment: Partial<PayrollPayment>; workLogIds?: string[] }) =>
      api.createPayrollPayment(payment, workLogIds ?? []),
    onSuccess: (saved) => {
      qc.setQueryData<PayrollPayment[]>(qk.payroll, (prev) => [saved, ...(prev ?? [])]);
      // Paying also stamps work logs and creates an expense.
      qc.invalidateQueries({ queryKey: qk.workLogs });
      qc.invalidateQueries({ queryKey: qk.expenses });
    },
  });
}
export function useDeletePayrollPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.deletePayrollPayment,
    onSuccess: (_v, id) => {
      qc.setQueryData<PayrollPayment[]>(qk.payroll, (prev) => (prev ?? []).filter((x) => x.id !== id));
      qc.invalidateQueries({ queryKey: qk.workLogs });
    },
  });
}
