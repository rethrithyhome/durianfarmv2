// Daily attendance, kept the way the paper book is:
//   ✓  = a full day's pay (the worker's default_day_amount)
//   X  = absent, 0
//   a number = what was earned that day (12,500 / 15,000 / 20,000 / 25,000 …)
// Stored as work_logs.day_amount, one row per worker per date.

import type { Worker, WorkLog } from "@/types/domain";

export const NO_TEAM = "__none__";
export const QUICK_AMOUNTS = [12500, 15000, 20000, 25000, 30000];

export type CellKind = "full" | "absent" | "half" | "other" | "none";

/** Workers paid by the day — the ones on the attendance sheet. */
export const isDailyWorker = (w: Worker) => w.wageType === "hourly" && w.dailyRateMode === "daily";

export const teamKey = (w: Worker) => w.team?.trim() || NO_TEAM;
export const teamLabel = (key: string) => (key === NO_TEAM ? "គ្មានក្រុម" : key);

export function cellKind(amount: number | undefined | null, def: number | null | undefined): CellKind {
  if (amount == null) return "none";
  if (amount === 0) return "absent";
  if (def && amount === def) return "full";
  if (def && amount === def / 2) return "half";
  return "other";
}

/** Tapping a row: ✓ → X → half → ✓. Without a default amount there is no
 * ✓/half, so it goes X ↔ empty and the amount is typed with "ផ្សេង". */
export function nextTap(amount: number | undefined, def: number | null | undefined): number | undefined {
  if (!def) return amount === 0 ? undefined : 0;
  const k = cellKind(amount, def);
  if (k === "full") return 0;
  if (k === "absent") return def / 2;
  return def;
}

/** What a cell shows in the book. */
export function cellText(amount: number | undefined | null, def: number | null | undefined): string {
  const k = cellKind(amount, def);
  if (k === "full") return "✓";
  if (k === "absent") return "X";
  if (k === "none") return "";
  const n = amount as number;
  return n >= 1000 && n % 1000 === 0 ? `${n / 1000}k` : n % 500 === 0 && n >= 1000 ? `${(n / 1000).toFixed(1)}k` : n.toLocaleString("en-US");
}

export const shortRiel = (n: number) => "៛" + Math.round(n).toLocaleString("en-US");

export function addDaysISO(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function datesBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to && out.length < 62; d = addDaysISO(d, 1)) out.push(d);
  return out;
}

/** The book's ten-day pages: 1–10, 11–20, 21–end of month. */
export function bookPeriod(iso: string): { from: string; to: string } {
  const [y, m, d] = iso.split("-").map(Number);
  const ym = `${y}-${String(m).padStart(2, "0")}`;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (d <= 10) return { from: `${ym}-01`, to: `${ym}-10` };
  if (d <= 20) return { from: `${ym}-11`, to: `${ym}-20` };
  return { from: `${ym}-21`, to: `${ym}-${String(last).padStart(2, "0")}` };
}

export interface DayTotals { present: number; absent: number; empty: number; amount: number }

export function dayTotals(workers: Worker[], amounts: Map<string, number | undefined>): DayTotals {
  const t: DayTotals = { present: 0, absent: 0, empty: 0, amount: 0 };
  for (const w of workers) {
    const a = amounts.get(w.id);
    if (a == null) t.empty++;
    else if (a === 0) t.absent++;
    else { t.present++; t.amount += a; }
  }
  return t;
}

export interface BookRow { worker: Worker; cells: (number | undefined)[]; days: number; amount: number }
export interface BookGroup { team: string; rows: BookRow[]; days: number; amount: number; perDay: number[] }

/** Rows by team for the book grid, with per-worker, per-team and grand totals. */
export function buildBook(workers: Worker[], logs: WorkLog[], dates: string[]) {
  const idx = new Map(dates.map((d, i) => [d, i]));
  const cells = new Map<string, (number | undefined)[]>();
  for (const l of logs) {
    const i = idx.get(l.date);
    if (i === undefined || l.dayAmount == null) continue;
    if (!cells.has(l.workerId)) cells.set(l.workerId, new Array(dates.length).fill(undefined));
    cells.get(l.workerId)![i] = l.dayAmount;
  }
  const groups = new Map<string, BookGroup>();
  for (const w of workers) {
    const c = cells.get(w.id) ?? new Array(dates.length).fill(undefined);
    const row: BookRow = {
      worker: w, cells: c,
      days: c.filter((a) => (a ?? 0) > 0).length,
      amount: c.reduce<number>((s, a) => s + (a ?? 0), 0),
    };
    const key = teamKey(w);
    if (!groups.has(key)) groups.set(key, { team: key, rows: [], days: 0, amount: 0, perDay: new Array(dates.length).fill(0) });
    const g = groups.get(key)!;
    g.rows.push(row); g.days += row.days; g.amount += row.amount;
    c.forEach((a, i) => { g.perDay[i] += a ?? 0; });
  }
  const list = [...groups.values()].sort((a, b) => (a.team === NO_TEAM ? 1 : b.team === NO_TEAM ? -1 : a.team.localeCompare(b.team, "km")));
  for (const g of list) g.rows.sort((a, b) => a.worker.name.localeCompare(b.worker.name, "km"));
  const perDay = new Array(dates.length).fill(0);
  list.forEach((g) => g.perDay.forEach((v, i) => { perDay[i] += v; }));
  return {
    groups: list,
    perDay,
    days: list.reduce((s, g) => s + g.days, 0),
    amount: list.reduce((s, g) => s + g.amount, 0),
  };
}
