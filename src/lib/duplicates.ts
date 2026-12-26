import type { Expense } from "@/types/domain";

/** Why two expenses look like the same spending recorded twice. */
export type DupReason = "invoice" | "amount" | "period";
export interface DupMatch { expense: Expense; reason: DupReason }
/** The part of an expense the comparison needs (also a form not saved yet). */
export type DupCandidate = Pick<Expense, "amount" | "currency" | "date" | "category"> & Partial<Expense>;

export const DUP_LABEL: Record<DupReason, string> = {
  invoice: "លេខវិក្កយបត្រដូចគ្នា",
  amount: "ចំនួនទឹកប្រាក់ដូចគ្នា",
  period: "មានក្នុងការកត់សរុបរួចហើយ",
};

/** Same supplier + same amount this close together deserves a look. */
const AMOUNT_WINDOW_DAYS = 14;
/** Suppliers restart their receipt books at 0001, so an old equal number
 * with another amount is a different purchase. */
const INVOICE_WINDOW_DAYS = 90;

const dayDiff = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;
const text = (s?: string | null) => (s ?? "").trim().toLowerCase().replace(/\s+/g, " ");

/** "CKS-0073632", "cks 73632" and "#CKS0073632" are the same number. */
export const invoiceKey = (s?: string | null) =>
  (s ?? "").toUpperCase().replace(/[^\p{L}\p{N}]/gu, "").replace(/(^|\D)0+(?=\d)/g, "$1");

function sameInvoice(a?: string | null, b?: string | null) {
  const x = invoiceKey(a), y = invoiceKey(b);
  if (!x || !y) return false;
  if (x === y) return true;
  // One was typed without its prefix: "73632" for "CKS-0073632".
  const [short, long] = x.length < y.length ? [x, y] : [y, x];
  return /^\d{4,}$/.test(short) && long.replace(/^\D+/, "") === short;
}

const vendorOf = (e: DupCandidate) => e.vendorId || text(e.vendor);

export function dupReason(a: DupCandidate, b: DupCandidate): DupReason | null {
  const sameMoney = a.amount === b.amount && a.currency === b.currency;
  const va = vendorOf(a), vb = vendorOf(b);
  const days = dayDiff(a.date, b.date);

  if (sameInvoice(a.invoiceNo, b.invoiceNo)) {
    if (va === vb && (sameMoney || days <= INVOICE_WINDOW_DAYS)) return "invoice";
    // Same receipt entered under another supplier.
    if (sameMoney && days <= AMOUNT_WINDOW_DAYS && invoiceKey(a.invoiceNo).length >= 4) return "invoice";
  }
  if (va !== vb) return null;

  if (sameMoney && days <= AMOUNT_WINDOW_DAYS) {
    // Two different receipt numbers on different days are two purchases.
    const bothNumbered = !!invoiceKey(a.invoiceNo) && !!invoiceKey(b.invoiceNo);
    if (va ? !(bothNumbered && days > 0) : a.category === b.category && text(a.note) === text(b.note)) return "amount";
  }
  if (va && (a.periodStart || b.periodStart)) {
    const [as, ae] = [a.periodStart ?? a.date, a.periodEnd ?? a.date];
    const [bs, be] = [b.periodStart ?? b.date, b.periodEnd ?? b.date];
    if (as <= be && bs <= ae) return "period";
  }
  return null;
}

const reviewed = (a: DupCandidate, b: DupCandidate) =>
  (!!b.id && !!a.dupOk?.includes(b.id)) || (!!a.id && !!b.dupOk?.includes(a.id));

const ORDER: DupReason[] = ["invoice", "amount", "period"];

/** Existing expenses that may be the same as `c`, strongest reason first. */
export function findDuplicates(c: DupCandidate, list: Expense[]): DupMatch[] {
  const out: DupMatch[] = [];
  for (const e of list) {
    if (e.id === c.id || reviewed(c, e)) continue;
    const reason = dupReason(c, e);
    if (reason) out.push({ expense: e, reason });
  }
  return out.sort((a, b) => ORDER.indexOf(a.reason) - ORDER.indexOf(b.reason) || b.expense.date.localeCompare(a.expense.date));
}

/** Every suspicious pair already in the books, not yet reviewed. Only
 * expenses sharing a receipt number, an amount or a supplier with a period
 * total are compared, so it stays fast as the books grow. */
export function duplicatePairs(list: Expense[]): { a: Expense; b: Expense; reason: DupReason }[] {
  const byDate = [...list].sort((x, y) => x.date.localeCompare(y.date));
  const periods = byDate.filter((e) => e.periodStart);
  const groups = new Map<string, Expense[]>();
  const add = (key: string, e: Expense) => { const g = groups.get(key); if (g) g.push(e); else groups.set(key, [e]); };
  for (const e of byDate) {
    const inv = invoiceKey(e.invoiceNo).replace(/^\D+(?=\d)/, "");
    if (inv) add(`i|${inv}`, e);
    add(`a|${vendorOf(e)}|${e.currency}|${e.amount}`, e);
  }
  const found = new Map<string, { a: Expense; b: Expense; reason: DupReason }>();
  const compare = (a: Expense, others: Expense[]) => {
    for (const { expense: b, reason } of findDuplicates(a, others)) {
      const key = [a.id, b.id].sort().join("|");
      if (!found.has(key)) found.set(key, a.date <= b.date ? { a, b, reason } : { a: b, b: a, reason });
    }
  };
  for (const g of groups.values()) if (g.length > 1) g.forEach((a, i) => compare(a, g.slice(i + 1)));
  for (const p of periods) compare(p, byDate.filter((e) => vendorOf(e) === vendorOf(p)));
  return [...found.values()].sort((x, y) => ORDER.indexOf(x.reason) - ORDER.indexOf(y.reason) || y.b.date.localeCompare(x.b.date));
}

/** One supplier's expenses that fall inside a from–to range. */
export const inPeriod = (list: Expense[], vendorId: string, from: string, to: string) =>
  list.filter((e) => e.vendorId === vendorId && (e.periodStart ?? e.date) <= to && (e.periodEnd ?? e.date) >= from)
    .sort((a, b) => a.date.localeCompare(b.date));
