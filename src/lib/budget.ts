import { localISO } from "@/lib/format";
import { ymOf } from "@/lib/profit";
import type { Expense, ExpenseCategoryDef } from "@/types/domain";

export type BudgetState = "ok" | "near" | "over";

export interface BudgetRow {
  key: string;
  name: string;
  budget: number;   // ៛ per month
  spent: number;    // ៛ this month
  pct: number;      // spent / budget (1 = 100%)
  state: BudgetState;
}

export interface BudgetStatus {
  ym: string;
  rows: BudgetRow[];          // only categories that have a budget, worst first
  totalBudget: number;
  totalSpent: number;         // in budgeted categories
  unbudgetedSpent: number;    // spent in categories without a budget
  /** How far through the month we are (0–1); 1 for past months. */
  pace: number;
}

export const stateOf = (pct: number): BudgetState => (pct > 1 ? "over" : pct >= 0.8 ? "near" : "ok");

const daysInMonth = (ym: string) => { const [y, m] = ym.split("-").map(Number); return new Date(y, m, 0).getDate(); };

export function budgetStatus(defs: ExpenseCategoryDef[], expenses: Expense[], ym: string, today = localISO(new Date())): BudgetStatus {
  const spentBy = new Map<string, number>();
  for (const e of expenses) if (ymOf(e.date) === ym) spentBy.set(e.category, (spentBy.get(e.category) ?? 0) + e.amountKhr);

  const rows: BudgetRow[] = defs
    .filter((d) => (d.monthlyBudget ?? 0) > 0)
    .map((d) => {
      const budget = d.monthlyBudget as number;
      const spent = spentBy.get(d.key) ?? 0;
      const pct = spent / budget;
      return { key: d.key, name: d.name, budget, spent, pct, state: stateOf(pct) };
    })
    .sort((a, b) => b.pct - a.pct);

  const budgeted = new Set(rows.map((r) => r.key));
  let unbudgetedSpent = 0;
  for (const [k, v] of spentBy) if (!budgeted.has(k)) unbudgetedSpent += v;

  const thisYm = ymOf(today);
  const pace = ym < thisYm ? 1 : ym > thisYm ? 0 : Number(today.slice(8, 10)) / daysInMonth(ym);

  return {
    ym, rows, pace, unbudgetedSpent,
    totalBudget: rows.reduce((s, r) => s + r.budget, 0),
    totalSpent: rows.reduce((s, r) => s + r.spent, 0),
  };
}

/** For the expense form: what adding `amountKhr` to `category` in the
 * month of `date` would do to that category's budget. Null if no budget. */
export function budgetImpact(
  defs: ExpenseCategoryDef[], expenses: Expense[], category: string, date: string, amountKhr: number, editingId?: string,
): { budget: number; spentBefore: number; spentAfter: number; state: BudgetState } | null {
  const def = defs.find((d) => d.key === category);
  const budget = def?.monthlyBudget ?? 0;
  if (!(budget > 0)) return null;
  const ym = ymOf(date);
  const spentBefore = expenses
    .filter((e) => e.category === category && ymOf(e.date) === ym && e.id !== editingId)
    .reduce((s, e) => s + e.amountKhr, 0);
  const spentAfter = spentBefore + amountKhr;
  return { budget, spentBefore, spentAfter, state: stateOf(spentAfter / budget) };
}
