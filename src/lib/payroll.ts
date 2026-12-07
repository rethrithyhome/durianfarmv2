import { toKhr } from "@/lib/currency";
import type { PayrollPayment, Worker, WorkLog } from "@/types/domain";

export interface PayrollCycle {
  start: string; // YYYY-MM-DD inclusive
  end: string;   // YYYY-MM-DD inclusive
  label: string;
}

const MONTHS = ["មករា", "កុម្ភៈ", "មីនា", "មេសា", "ឧសភា", "មិថុនា", "កក្កដា", "សីហា", "កញ្ញា", "តុលា", "វិច្ឆិកា", "ធ្នូ"];

function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function shortLabel(d: Date): string {
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/**
 * Builds the payroll cycle containing `ref`, given a cycle that starts on
 * `startDay` of each month. With startDay = 15, a date of 20 Sep falls in
 * the 15 Sep – 14 Oct cycle, while 3 Sep falls in 15 Aug – 14 Sep.
 * startDay = 1 gives ordinary calendar months.
 */
export function cycleFor(ref: Date, startDay: number): PayrollCycle {
  const day = Math.min(Math.max(Math.floor(startDay) || 1, 1), 28);
  const start = new Date(ref.getFullYear(), ref.getMonth(), day);
  if (ref.getDate() < day) start.setMonth(start.getMonth() - 1);
  const end = new Date(start.getFullYear(), start.getMonth() + 1, day - 1);
  return {
    start: iso(start),
    end: iso(end),
    label: day === 1
      ? `${MONTHS[start.getMonth()]} ${start.getFullYear()}`
      : `${shortLabel(start)} – ${shortLabel(end)} ${end.getFullYear()}`,
  };
}

/** Steps a cycle backwards (offset -1) or forwards (offset +1). */
export function shiftCycle(cycle: PayrollCycle, startDay: number, offset: number): PayrollCycle {
  const start = new Date(cycle.start);
  start.setMonth(start.getMonth() + offset);
  return cycleFor(start, startDay);
}

/** Inclusive date-range check against a cycle. */
export function isInCycle(dateISO: string, cycle: PayrollCycle): boolean {
  return dateISO >= cycle.start && dateISO <= cycle.end;
}

function daysBetween(startISO: string, endISO: string): number {
  const ms = new Date(endISO).getTime() - new Date(startISO).getTime();
  return Math.round(ms / 86400000) + 1; // inclusive of both ends
}

/**
 * The fraction of a cycle a salaried worker was actually employed for.
 * Someone who started mid-cycle gets a proportional share of that first
 * month rather than the full salary; everyone else gets 1.
 */
export function cycleWorkedFraction(cycle: PayrollCycle, startDate?: string | null): number {
  if (!startDate) return 1;
  if (startDate <= cycle.start) return 1;      // already employed before this cycle
  if (startDate > cycle.end) return 0;         // hadn't started yet
  const total = daysBetween(cycle.start, cycle.end);
  const worked = daysBetween(startDate, cycle.end);
  return total > 0 ? worked / total : 1;
}

/* ------------------------------------------------------------------ */
/* What is owed right now — shared by the Home card and anything else  */
/* that needs the same numbers as the Payroll page.                    */
/* ------------------------------------------------------------------ */


export interface SalaryRow {
  worker: Worker;
  amount: number;       // this cycle, in the worker's currency (pro-rated)
  amountKhr: number;
  fraction: number;     // share of the cycle worked (1 = full month)
  paid: boolean;        // already paid for this cycle
  /** Last cycle's salary was never paid although earlier ones were. */
  missedPrev: { cycle: PayrollCycle; amount: number; amountKhr: number } | null;
}

export interface DailyRow {
  worker: Worker;
  days: number;         // unpaid days with an amount / hours
  hours: number;
  amount: number;       // in the worker's currency
  amountKhr: number;
  oldest: string;       // earliest unpaid day
}

export interface PayrollSummary {
  cycle: PayrollCycle;
  daysToPayday: number; // days until the cycle's last day (0 = today)
  salaries: SalaryRow[];
  daily: DailyRow[];
  salaryDueKhr: number;  // unpaid salaries this cycle + missed last cycle
  dailyDueKhr: number;
  totalDueKhr: number;
  paidThisCycleKhr: number;
}

export function payrollSummary(
  workers: Worker[], logs: WorkLog[], payments: PayrollPayment[],
  opts: { startDay: number; exchangeRate: number; today?: Date },
): PayrollSummary {
  const today = opts.today ?? new Date();
  const cycle = cycleFor(today, opts.startDay);
  const prev = shiftCycle(cycle, opts.startDay, -1);
  const active = workers.filter((w) => w.status === "active");
  const rate = opts.exchangeRate;
  const paidFor = (w: Worker, c: PayrollCycle) =>
    payments.some((p) => p.workerId === w.id && p.wageType === "monthly" && p.cycleStart === c.start);

  const salaries: SalaryRow[] = active.filter((w) => w.wageType === "monthly").map((w) => {
    const fraction = cycleWorkedFraction(cycle, w.startDate);
    const amount = w.wageRate * fraction;
    // Only flag last cycle as missed if this worker has been paid through
    // the app before it — otherwise it's just history from before the app.
    const paidBefore = payments.some((p) => p.workerId === w.id && p.wageType === "monthly" && p.cycleStart < prev.start);
    const prevFraction = cycleWorkedFraction(prev, w.startDate);
    const missed = paidBefore && prevFraction > 0 && !paidFor(w, prev);
    const prevAmount = w.wageRate * prevFraction;
    return {
      worker: w, amount, amountKhr: toKhr(amount, w.wageCurrency, rate), fraction, paid: paidFor(w, cycle),
      missedPrev: missed ? { cycle: prev, amount: prevAmount, amountKhr: toKhr(prevAmount, w.wageCurrency, rate) } : null,
    };
  });

  const daily: DailyRow[] = active.filter((w) => w.wageType === "hourly").map((w) => {
    const unpaid = logs.filter((l) => l.workerId === w.id && !l.paymentId);
    const byDay = w.dailyRateMode === "daily";
    const days = byDay ? unpaid.filter((l) => (l.dayAmount ?? 0) > 0).length : unpaid.filter((l) => l.hours > 0).length;
    const hours = unpaid.reduce((s, l) => s + l.hours, 0);
    const amount = byDay ? unpaid.reduce((s, l) => s + (l.dayAmount ?? 0), 0) : hours * w.wageRate;
    const oldest = unpaid.map((l) => l.date).sort()[0] ?? "";
    return { worker: w, days, hours, amount, amountKhr: toKhr(amount, w.wageCurrency, rate), oldest };
  }).filter((r) => r.amount > 0);

  const salaryDueKhr = salaries.reduce((s, r) => s + (r.paid ? 0 : r.amountKhr) + (r.missedPrev?.amountKhr ?? 0), 0);
  const dailyDueKhr = daily.reduce((s, r) => s + r.amountKhr, 0);
  const paidThisCycleKhr = payments.filter((p) => isInCycle(p.paidDate, cycle)).reduce((s, p) => s + p.amountKhr, 0);
  const endMs = new Date(`${cycle.end}T00:00:00`).getTime();
  const todayMs = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();

  return {
    cycle, daysToPayday: Math.max(0, Math.round((endMs - todayMs) / 86400000)),
    salaries, daily, salaryDueKhr, dailyDueKhr, totalDueKhr: salaryDueKhr + dailyDueKhr, paidThisCycleKhr,
  };
}
