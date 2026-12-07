import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "@/api";
import { EXPENSE_CATEGORIES } from "@/lib/constants";
import { uid } from "@/lib/format";
import type { ExpenseCategoryDef, Vendor } from "@/types/domain";
import { qk } from "./queryKeys";

// Vendors and categories are small reference lists that other records
// point at by id/key, so they're saved online only (no offline queue):
// an expense queued offline must never reference a vendor that only
// exists as a temporary local id.

export function useVendors(enabled: boolean) {
  return useQuery({ queryKey: qk.vendors, queryFn: () => api.listVendors(), enabled, staleTime: 5 * 60_000 });
}
export function useSaveVendor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: Partial<Vendor>) => (v.id ? api.updateVendor(v as Vendor) : api.createVendor(v)),
    onSuccess: (saved) => {
      qc.setQueryData<Vendor[]>(qk.vendors, (prev) => {
        const list = prev ?? [];
        const next = list.some((x) => x.id === saved.id) ? list.map((x) => (x.id === saved.id ? saved : x)) : [...list, saved];
        return next.sort((a, b) => a.name.localeCompare(b.name));
      });
      qc.invalidateQueries({ queryKey: qk.expenses });
    },
  });
}
export function useDeleteVendor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deleteVendor(id).then(() => id),
    onSuccess: (id) => {
      qc.setQueryData<Vendor[]>(qk.vendors, (prev) => (prev ?? []).filter((x) => x.id !== id));
      qc.invalidateQueries({ queryKey: qk.expenses });
    },
  });
}

export function useExpenseCategories(enabled: boolean) {
  return useQuery({ queryKey: qk.expenseCategories, queryFn: () => api.listExpenseCategories(), enabled, staleTime: 5 * 60_000 });
}
export function useSaveExpenseCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (c: Partial<ExpenseCategoryDef> & { name: string }) =>
      c.id ? api.updateExpenseCategory(c as ExpenseCategoryDef)
           : api.createExpenseCategory({ name: c.name, key: c.key ?? `cat-${uid()}`, sortOrder: c.sortOrder ?? 999 }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.expenseCategories }),
  });
}
/** Saves monthly budgets. Categories still on the built-in defaults (no
 * row yet) are created first so the budget has somewhere to live. */
export function useSaveBudgets() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (items: { id?: string; key: string; name: string; sortOrder: number; budget: number | null }[]) => {
      for (const it of items) {
        const id = it.id ?? (await api.createExpenseCategory({ name: it.name, key: it.key, sortOrder: it.sortOrder })).id;
        await api.setCategoryBudget(id, it.budget);
      }
    },
    onSettled: () => qc.invalidateQueries({ queryKey: qk.expenseCategories }),
  });
}
export function useDeleteExpenseCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deleteExpenseCategory(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.expenseCategories }),
  });
}

export interface CategoryOption { key: string; label: string }

/**
 * The farm's category list as {key,label} options, plus a label lookup.
 * Falls back to the built-in defaults while loading / offline, and
 * still names old or deleted keys found on historical expenses.
 */
export function useCategoryOptions(enabled: boolean) {
  const q = useExpenseCategories(enabled);
  return useMemo(() => {
    const defs = q.data && q.data.length > 0 ? q.data : null;
    const options: CategoryOption[] = defs
      ? defs.map((d) => ({ key: d.key, label: d.name }))
      : EXPENSE_CATEGORIES.map((c) => ({ key: c.key, label: c.label }));
    const map = new Map(options.map((o) => [o.key, o.label]));
    const label = (key: string): string =>
      map.get(key) ?? EXPENSE_CATEGORIES.find((c) => c.key === key)?.label ?? "ផ្សេងៗ";
    return { options, label, defs: q.data ?? [], isPending: q.isPending };
  }, [q.data, q.isPending]);
}
