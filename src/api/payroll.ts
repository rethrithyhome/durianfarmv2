import { supabase, DEFAULT_FARM_ID } from "@/lib/supabaseClient";
import { must } from "./_shared";
import type { Currency, PayrollPayment, WageType, WorkLog } from "@/types/domain";

/* ---------------- WORK LOGS ---------------- */
interface WorkLogRow { id: string; worker_id: string; date: string; hours: number; day_amount: number | null; note: string | null; payment_id: string | null }
const logFromRow = (r: WorkLogRow): WorkLog => ({
  id: r.id, workerId: r.worker_id, date: r.date, hours: Number(r.hours), dayAmount: r.day_amount == null ? null : Number(r.day_amount), note: r.note, paymentId: r.payment_id,
});
const logToRow = (l: Partial<WorkLog>, farmId: string) => ({
  farm_id: farmId, worker_id: l.workerId, date: l.date, hours: l.hours ?? 0, day_amount: l.dayAmount ?? null, note: l.note || null,
});

export async function listWorkLogs(farmId: string = DEFAULT_FARM_ID): Promise<WorkLog[]> {
  const rows = must(await supabase.from("work_logs").select("*").eq("farm_id", farmId).order("date", { ascending: false }));
  return (rows as WorkLogRow[]).map(logFromRow);
}
/** Upsert on (worker, date) — re-recording the same day corrects the
 * hours instead of creating a duplicate entry. */
export async function saveWorkLog(l: Partial<WorkLog>, farmId: string = DEFAULT_FARM_ID): Promise<WorkLog> {
  const row = must(await supabase.from("work_logs").upsert(logToRow(l, farmId), { onConflict: "worker_id,date" }).select().single<WorkLogRow>());
  return logFromRow(row);
}
/** One whole day of attendance in a single request: upsert on
 * (worker, date). Days already paid out keep their amount (a database
 * trigger enforces this), so replaying an old offline save is safe. */
export interface DayEntry { workerId: string; amount: number }
export async function saveAttendanceDay(p: { date: string; entries: DayEntry[] }, farmId: string = DEFAULT_FARM_ID): Promise<WorkLog[]> {
  if (p.entries.length === 0) return [];
  const rows = p.entries.map((e) => ({
    farm_id: farmId, worker_id: e.workerId, date: p.date, hours: 0, day_amount: e.amount, worked: e.amount > 0,
  }));
  const saved = must(await supabase.from("work_logs").upsert(rows, { onConflict: "worker_id,date" }).select());
  return (saved as WorkLogRow[]).map(logFromRow);
}
export async function deleteWorkLog(id: string): Promise<void> {
  must(await supabase.from("work_logs").delete().eq("id", id));
}

/* ---------------- PAYROLL PAYMENTS ---------------- */
interface PaymentRow {
  id: string; worker_id: string; wage_type: WageType; hours: number | null;
  cycle_start: string; cycle_end: string;
  amount: number; currency: Currency; amount_khr: number; exchange_rate: number;
  paid_date: string; expense_id: string | null; note: string | null;
}
const payFromRow = (r: PaymentRow): PayrollPayment => ({
  id: r.id, workerId: r.worker_id, wageType: r.wage_type ?? "monthly", hoursPaid: r.hours == null ? null : Number(r.hours),
  cycleStart: r.cycle_start, cycleEnd: r.cycle_end,
  amount: Number(r.amount), currency: r.currency, amountKhr: Number(r.amount_khr),
  exchangeRate: Number(r.exchange_rate), paidDate: r.paid_date, expenseId: r.expense_id, note: r.note,
});
const payToRow = (p: Partial<PayrollPayment>, farmId: string) => ({
  farm_id: farmId, worker_id: p.workerId, wage_type: p.wageType ?? "monthly", hours: p.hoursPaid ?? null,
  cycle_start: p.cycleStart, cycle_end: p.cycleEnd,
  amount: p.amount ?? 0, currency: p.currency ?? "KHR", amount_khr: p.amountKhr ?? 0,
  exchange_rate: p.exchangeRate ?? 4100, paid_date: p.paidDate, expense_id: p.expenseId || null, note: p.note || null,
});

export async function listPayrollPayments(farmId: string = DEFAULT_FARM_ID): Promise<PayrollPayment[]> {
  const rows = must(await supabase.from("payroll_payments").select("*").eq("farm_id", farmId).order("paid_date", { ascending: false }));
  return (rows as PaymentRow[]).map(payFromRow);
}

/**
 * Records a payment and, for hourly workers, stamps the work-log rows it
 * covers so those days can't be paid a second time. Any number of
 * payouts per month is fine — the days themselves are what's tracked.
 */
export async function createPayrollPayment(
  p: Partial<PayrollPayment>,
  workLogIds: string[] = [],
  farmId: string = DEFAULT_FARM_ID
): Promise<PayrollPayment> {
  const payment = payFromRow(must(await supabase.from("payroll_payments").insert(payToRow(p, farmId)).select().single<PaymentRow>()));
  if (workLogIds.length > 0) {
    const res = await supabase.from("work_logs").update({ payment_id: payment.id }).in("id", workLogIds);
    if (res.error) throw res.error;
  }
  return payment;
}

/** Deleting a payment releases the days it covered back to unpaid. */
export async function deletePayrollPayment(id: string): Promise<void> {
  const release = await supabase.from("work_logs").update({ payment_id: null }).eq("payment_id", id);
  if (release.error) throw release.error;
  must(await supabase.from("payroll_payments").delete().eq("id", id));
}
