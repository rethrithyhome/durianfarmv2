import { addTotals, emptyTotals, fmtCurrency, type Totals } from "@/lib/currency";
import { fmtDate, localISO } from "@/lib/format";
import { C } from "@/lib/tokens";
import type { Customer, Expense, Sale, Vendor } from "@/types/domain";

/** What the customer still owes on a sale, in the sale's own currency. */
export function saleBalance(s: Sale): number {
  if (s.paid !== false) return 0;
  return Math.max(0, s.totalRevenue - (s.amountPaid || 0));
}

/** Same, converted at the sale's frozen rate. */
export function saleBalanceKhr(s: Sale): number {
  const b = saleBalance(s);
  return s.currency === "USD" ? b * (s.exchangeRate || 4100) : b;
}

export type DueState = "overdue" | "today" | "soon" | "later" | "none";

const dayMs = 86400000;
const toDay = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00`).getTime();

/** Days from today to `due` (negative = late). */
export function daysUntil(due: string, today = localISO(new Date())): number {
  return Math.round((toDay(due) - toDay(today)) / dayMs);
}

export function dueState(due: string | null | undefined, today?: string): DueState {
  if (!due) return "none";
  const d = daysUntil(due, today);
  if (d < 0) return "overdue";
  if (d === 0) return "today";
  if (d <= 3) return "soon";
  return "later";
}

/** Short Khmer label for a due date: "ហួស 3 ថ្ងៃ", "ថ្ងៃនេះ", "នៅ 2 ថ្ងៃ". */
export function dueLabel(due: string | null | undefined, today?: string): string {
  if (!due) return "";
  const d = daysUntil(due, today);
  if (d < 0) return `ហួសកំណត់ ${-d} ថ្ងៃ`;
  if (d === 0) return "ត្រូវបង់ថ្ងៃនេះ";
  if (d === 1) return "ត្រូវបង់ថ្ងៃស្អែក";
  return `នៅ ${d} ថ្ងៃទៀត`;
}

/** Rank for sorting: most urgent first (overdue, today, soon, later, no date). */
const rank: Record<DueState, number> = { overdue: 0, today: 1, soon: 2, later: 3, none: 4 };

export interface DebtGroup<T> {
  key: string;
  name: string;
  phone?: string | null;
  items: T[];
  totals: Totals;          // outstanding, per currency
  totalKhr: number;        // outstanding, in riel (for sorting / summary)
  earliestDue: string | null;
  state: DueState;         // worst state among its items
  oldestDate: string;      // earliest sale/expense date among its items
}

function finish<T>(g: DebtGroup<T>, dueOf: (t: T) => string | null | undefined, dateOf: (t: T) => string, today?: string) {
  const dues = g.items.map(dueOf).filter((d): d is string => !!d).sort();
  g.earliestDue = dues[0] ?? null;
  g.state = g.items.map((t) => dueState(dueOf(t), today)).sort((a, b) => rank[a] - rank[b])[0] ?? "none";
  g.oldestDate = g.items.map(dateOf).sort()[0] ?? "";
  g.items.sort((a, b) => rank[dueState(dueOf(a), today)] - rank[dueState(dueOf(b), today)] || (dueOf(a) ?? dateOf(a)).localeCompare(dueOf(b) ?? dateOf(b)));
}

const byUrgency = <T,>(a: DebtGroup<T>, b: DebtGroup<T>) =>
  rank[a.state] - rank[b.state] || (a.earliestDue ?? "9999").localeCompare(b.earliestDue ?? "9999") || b.totalKhr - a.totalKhr;

/** Customers who still owe us, most urgent first. */
export function customerDebts(sales: Sale[], customers: Customer[], today?: string): DebtGroup<Sale>[] {
  const map = new Map<string, DebtGroup<Sale>>();
  for (const s of sales) {
    const bal = saleBalance(s);
    if (bal <= 0) continue;
    const key = s.customerId ?? "_none";
    let g = map.get(key);
    if (!g) {
      const c = customers.find((x) => x.id === s.customerId);
      g = { key, name: c?.name ?? "អតិថិជនមិនបញ្ជាក់ឈ្មោះ", phone: c?.phone, items: [], totals: emptyTotals(), totalKhr: 0, earliestDue: null, state: "none", oldestDate: "" };
      map.set(key, g);
    }
    g.items.push(s);
    g.totals = addTotals(g.totals, bal, s.currency);
    g.totalKhr += saleBalanceKhr(s);
  }
  const out = [...map.values()];
  out.forEach((g) => finish(g, (s) => s.dueDate, (s) => s.date, today));
  return out.sort(byUrgency);
}

/** Depots/vendors we still owe, most urgent first. */
export function vendorDebts(expenses: Expense[], vendors: Vendor[], today?: string): DebtGroup<Expense>[] {
  const map = new Map<string, DebtGroup<Expense>>();
  for (const e of expenses) {
    if (e.paid) continue;
    const key = e.vendorId ?? `name:${e.vendor ?? ""}`;
    let g = map.get(key);
    if (!g) {
      const v = vendors.find((x) => x.id === e.vendorId);
      g = { key, name: v?.name ?? e.vendor ?? "មិនបញ្ជាក់ដេប៉ូ", phone: v?.phone, items: [], totals: emptyTotals(), totalKhr: 0, earliestDue: null, state: "none", oldestDate: "" };
      map.set(key, g);
    }
    g.items.push(e);
    g.totals = addTotals(g.totals, e.amount, e.currency);
    g.totalKhr += e.amountKhr;
  }
  const out = [...map.values()];
  out.forEach((g) => finish(g, (e) => e.dueDate, (e) => e.date, today));
  return out.sort(byUrgency);
}

export const dueColor = (s: DueState) => (s === "overdue" ? C.red : s === "today" || s === "soon" ? C.goldDeep : C.inkSoft);

/** Applies a payment of `amount` (sale currency) received on `date`. */
export function applyPayment(s: Sale, amount: number, date: string): Sale {
  const received = (s.amountPaid || 0) + amount;
  const line = `ទទួល ${fmtCurrency(amount, s.currency)} ថ្ងៃ ${fmtDate(date)}`;
  const note = s.note ? `${s.note}\n${line}` : line;
  if (received >= s.totalRevenue - (s.currency === "USD" ? 0.005 : 0.5)) {
    return { ...s, paid: true, amountPaid: 0, paidDate: date, dueDate: null, note };
  }
  return { ...s, amountPaid: received, note };
}
