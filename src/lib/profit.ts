import type { Expense, Sale } from "@/types/domain";

/** "YYYY-MM" for a "YYYY-MM-DD" date string — read straight from the text
 * so a time zone can never push a sale into the neighbouring month. */
export const ymOf = (date: string): string => date.slice(0, 7);

export function shiftYm(ym: string, by: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + by, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export interface MonthProfit {
  ym: string;
  revenue: number;   // ៛
  expense: number;   // ៛ — payroll paid out is already an expense ("labor")
  profit: number;    // ៛
  sales: number;     // number of sale records
  byCategory: { key: string; total: number }[]; // largest first
}

/** Revenue, costs and profit for every month that has any activity,
 * keyed by "YYYY-MM". All in riel, using each record's frozen rate. */
export function profitByMonth(sales: Sale[], expenses: Expense[]): Map<string, MonthProfit> {
  const out = new Map<string, MonthProfit>();
  const cats = new Map<string, Map<string, number>>();
  const get = (ym: string) => {
    let m = out.get(ym);
    if (!m) { m = { ym, revenue: 0, expense: 0, profit: 0, sales: 0, byCategory: [] }; out.set(ym, m); }
    return m;
  };
  for (const s of sales) { const m = get(ymOf(s.date)); m.revenue += s.totalRevenueKhr; m.sales += 1; }
  for (const e of expenses) {
    const ym = ymOf(e.date);
    get(ym).expense += e.amountKhr;
    let c = cats.get(ym); if (!c) { c = new Map(); cats.set(ym, c); }
    c.set(e.category, (c.get(e.category) ?? 0) + e.amountKhr);
  }
  for (const m of out.values()) {
    m.profit = m.revenue - m.expense;
    m.byCategory = [...(cats.get(m.ym) ?? new Map<string, number>())]
      .map(([key, total]) => ({ key, total })).sort((a, b) => b.total - a.total);
  }
  return out;
}

export const emptyMonth = (ym: string): MonthProfit => ({ ym, revenue: 0, expense: 0, profit: 0, sales: 0, byCategory: [] });
