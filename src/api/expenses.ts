import { supabase, DEFAULT_FARM_ID } from "@/lib/supabaseClient";
import { must, withClientId } from "./_shared";
import type { Currency, Expense, ExpenseCategory, Receipt } from "@/types/domain";

interface ExpenseRow {
  id: string; category: ExpenseCategory; amount: number; currency: Currency;
  amount_khr: number; exchange_rate: number; date: string;
  paid: boolean; paid_date: string | null; vendor: string | null;
  vendor_id: string | null; invoice_no: string | null;
  receipt_url: string | null; receipt_name: string | null; more_receipts: Receipt[] | null;
  tree_id: string | null; note: string | null; due_date: string | null;
  period_start: string | null; period_end: string | null; dup_ok: string[] | null;
}
const fromRow = (r: ExpenseRow): Expense => ({
  id: r.id, category: r.category, amount: Number(r.amount), currency: r.currency ?? "KHR",
  amountKhr: Number(r.amount_khr ?? r.amount), exchangeRate: Number(r.exchange_rate ?? 4100),
  date: r.date, paid: r.paid ?? true, paidDate: r.paid_date, vendor: r.vendor,
  vendorId: r.vendor_id, invoiceNo: r.invoice_no,
  receiptUrl: r.receipt_url, receiptName: r.receipt_name, moreReceipts: r.more_receipts ?? [],
  treeId: r.tree_id, note: r.note, dueDate: r.due_date,
  periodStart: r.period_start, periodEnd: r.period_end, dupOk: r.dup_ok ?? [],
});
const toRow = (e: Partial<Expense>, farmId: string) => ({
  farm_id: farmId, category: e.category, amount: e.amount, currency: e.currency ?? "KHR",
  amount_khr: e.amountKhr ?? e.amount, exchange_rate: e.exchangeRate ?? 4100,
  date: e.date, paid: e.paid ?? true, paid_date: e.paidDate ?? null, vendor: e.vendor || null,
  vendor_id: e.vendorId || null, invoice_no: e.invoiceNo?.trim() || null,
  receipt_url: e.receiptUrl || null, receipt_name: e.receiptName || null,
  // Left out (not emptied) when a change queued by an older version lacks it.
  more_receipts: e.moreReceipts,
  tree_id: e.treeId || null, note: e.note || null,
  due_date: e.paid === false ? e.dueDate || null : null,
  period_start: e.periodStart || null, period_end: e.periodEnd || null, dup_ok: e.dupOk ?? [],
});

export async function listExpenses(farmId: string = DEFAULT_FARM_ID): Promise<Expense[]> {
  const rows = must(await supabase.from("expenses").select("*").eq("farm_id", farmId).order("date", { ascending: false }));
  return (rows as ExpenseRow[]).map(fromRow);
}
export async function createExpense(e: Partial<Expense>, farmId: string = DEFAULT_FARM_ID): Promise<Expense> {
  return fromRow(must(await supabase.from("expenses").insert(withClientId(toRow(e, farmId), e.id)).select().single<ExpenseRow>()));
}
export async function updateExpense(e: Expense, farmId: string = DEFAULT_FARM_ID): Promise<Expense> {
  return fromRow(must(await supabase.from("expenses").update(toRow(e, farmId)).eq("id", e.id).select().single<ExpenseRow>()));
}
export async function deleteExpense(id: string): Promise<void> {
  must(await supabase.from("expenses").delete().eq("id", id));
}

/** Marks a batch of credit-purchase expenses as settled in one go — the
 * same "select several, pay together" pattern used for daily wages. */
export async function settleExpenses(ids: string[], paidDate: string): Promise<Expense[]> {
  const rows = must(await supabase.from("expenses").update({ paid: true, paid_date: paidDate }).in("id", ids).select());
  return (rows as ExpenseRow[]).map(fromRow);
}
