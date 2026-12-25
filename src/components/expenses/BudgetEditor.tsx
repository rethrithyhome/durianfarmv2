import { useMemo, useState } from "react";
import { SheetModal } from "@/components/ui/SheetModal";
import { PrimaryButton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/Toast";
import { useCategoryOptions, useSaveBudgets } from "@/hooks/useVendors";
import { fmtCurrency } from "@/lib/currency";
import { errorMessage } from "@/lib/errors";
import { shiftYm, ymOf } from "@/lib/profit";
import { localISO } from "@/lib/format";
import { C } from "@/lib/tokens";
import type { Expense } from "@/types/domain";

/** Set a monthly riel budget per expense category. Shows the last three
 * months' average spend beside each one as a starting point. */
export function BudgetEditor({ expenses, onClose }: { expenses: Expense[]; onClose: () => void }) {
  const toast = useToast();
  const cats = useCategoryOptions(true);
  const save = useSaveBudgets();
  const [error, setError] = useState("");

  const rows = useMemo(() => cats.options.map((o, i) => {
    const def = cats.defs.find((d) => d.key === o.key);
    return { id: def?.id, key: o.key, name: o.label, sortOrder: def?.sortOrder ?? i, budget: def?.monthlyBudget ?? null };
  }), [cats.options, cats.defs]);

  // Average of the three full months before this one, per category.
  const avg = useMemo(() => {
    const thisYm = ymOf(localISO(new Date()));
    const months = new Set([1, 2, 3].map((n) => shiftYm(thisYm, -n)));
    const m = new Map<string, number>();
    for (const e of expenses) if (months.has(ymOf(e.date))) m.set(e.category, (m.get(e.category) ?? 0) + e.amountKhr / 3);
    return m;
  }, [expenses]);

  const [draft, setDraft] = useState<Record<string, string>>({});
  const valueOf = (key: string, budget: number | null) => draft[key] ?? (budget ? String(budget) : "");
  const total = rows.reduce((s, r) => s + (Number(valueOf(r.key, r.budget)) || 0), 0);

  const submit = async () => {
    const changed = rows
      .map((r) => ({ ...r, next: draft[r.key] === undefined ? r.budget : (Number(draft[r.key]) > 0 ? Number(draft[r.key]) : null) }))
      .filter((r) => r.next !== r.budget)
      .map((r) => ({ id: r.id, key: r.key, name: r.name, sortOrder: r.sortOrder, budget: r.next }));
    if (changed.length === 0) { onClose(); return; }
    setError("");
    try {
      await save.mutateAsync(changed);
      toast.success("បានរក្សាទុកថវិកា");
      onClose();
    } catch (err) { setError(errorMessage(err)); }
  };

  return (
    <SheetModal title="ថវិកាប្រចាំខែ" onClose={onClose} guard>
      <div className="rounded-xl p-3 mb-3 text-[0.6875rem]" style={{ background: C.bgAlt, color: C.inkSoft }}>
        កំណត់ចំនួនអតិបរមា (៛) ដែលចង់ចំណាយក្នុងមួយខែ សម្រាប់ប្រភេទនីមួយៗ។ ទុកចន្លោះទំនេរ = គ្មានថវិកា។
        លេខតូចៗខាងក្រោមជា <b>មធ្យមភាគ ៣ ខែមុន</b> ដើម្បីជាគំនិត។
      </div>
      <div className="space-y-2.5 mb-3">
        {rows.map((r) => {
          const a = avg.get(r.key) ?? 0;
          return (
            <div key={r.key} className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold truncate" style={{ color: C.ink }}>{r.name}</div>
                <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>
                  {a > 0 ? <>មធ្យម {fmtCurrency(Math.round(a), "KHR")}/ខែ <button type="button" onClick={() => setDraft({ ...draft, [r.key]: String(Math.ceil(a / 10000) * 10000) })} className="font-semibold" style={{ color: C.greenMid }}>· ប្រើ</button></> : "មិនទាន់មានចំណាយ ៣ ខែមុន"}
                </div>
              </div>
              <div className="relative w-36 shrink-0">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs" style={{ color: C.inkSoft }}>៛</span>
                <input
                  type="number" min="0" inputMode="numeric" placeholder="គ្មាន"
                  value={valueOf(r.key, r.budget)}
                  onChange={(e) => setDraft({ ...draft, [r.key]: e.target.value })}
                  className="w-full rounded-xl pl-6 pr-2 py-2 text-xs text-right outline-none"
                  style={{ background: C.bgAlt, border: `1px solid ${C.line}`, color: C.ink }}
                />
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex justify-between text-xs font-bold mb-4 pt-2" style={{ borderTop: `1px solid ${C.line}`, color: C.green }}>
        <span>ថវិកាសរុបក្នុងមួយខែ</span><span>{fmtCurrency(total, "KHR")}</span>
      </div>
      {error && <div className="text-[0.6875rem] mb-3" style={{ color: C.red }}>{error}</div>}
      <PrimaryButton full onClick={submit} disabled={save.isPending}>{save.isPending ? "កំពុងរក្សាទុក..." : "រក្សាទុកថវិកា"}</PrimaryButton>
    </SheetModal>
  );
}
