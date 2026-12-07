// Builds the morning reminder for one farm from plain rows. Pure (no I/O)
// so it can be unit-tested; daily-reminders/index.ts loads the rows.

export interface DigestInput {
  today: string; // YYYY-MM-DD, farm local time (Asia/Phnom_Penh)
  payrollStartDay: number;
  sales: { customer_id: string | null; total_revenue: number; amount_paid: number; currency: string; exchange_rate: number; due_date: string | null }[];
  customers: { id: string; name: string }[];
  expenses: { vendor_id: string | null; vendor: string | null; amount_khr: number; due_date: string | null; paid: boolean; category: string; date: string; created_at: string }[];
  vendors: { id: string; name: string }[];
  workers: { id: string; name: string; wage_type: string; status: string; start_date: string | null }[];
  payments: { worker_id: string; wage_type: string; cycle_start: string }[];
  categories: { key: string; name: string; monthly_budget: number | null }[];
  /** ISO timestamp; expenses created after this count as "new since last digest". */
  since: string;
}

export interface Digest { lines: string[]; tag: string; url: string }

const riel = (n: number) => "៛" + Math.round(n).toLocaleString("en-US");
const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
};
const names = (list: string[], max = 2) => list.slice(0, max).join(", ") + (list.length > max ? ` និង ${list.length - max} ទៀត` : "");

function cycleFor(today: string, startDay: number) {
  const day = Math.min(Math.max(Math.floor(startDay) || 1, 1), 28);
  const [y, m, d] = today.split("-").map(Number);
  let sy = y, sm = m;
  if (d < day) { sm -= 1; if (sm === 0) { sm = 12; sy -= 1; } }
  const start = `${sy}-${String(sm).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const endD = new Date(Date.UTC(sy, sm, day - 1)); // same day next month, minus one
  return { start, end: endD.toISOString().slice(0, 10) };
}

export function buildDigest(i: DigestInput): Digest {
  const { today } = i;
  const tomorrow = addDays(today, 1);
  const lines: string[] = [];

  // 1. Customers who owe us
  const custName = (id: string | null) => i.customers.find((c) => c.id === id)?.name ?? "អតិថិជន";
  const owed = i.sales.map((s) => ({
    name: custName(s.customer_id),
    khr: Math.max(0, s.total_revenue - (s.amount_paid || 0)) * (s.currency === "USD" ? s.exchange_rate || 4100 : 1),
    due: s.due_date,
  })).filter((s) => s.khr > 0);
  const lateIn = owed.filter((s) => s.due && s.due < today);
  const soonIn = owed.filter((s) => s.due && s.due >= today && s.due <= tomorrow);
  if (lateIn.length) {
    const who = [...new Set(lateIn.map((s) => s.name))];
    lines.push(`🔴 អតិថិជនជំពាក់ហួសកំណត់៖ ${names(who)} · ${riel(lateIn.reduce((a, s) => a + s.khr, 0))}`);
  }
  if (soonIn.length) {
    const who = [...new Set(soonIn.map((s) => s.name))];
    lines.push(`📥 ត្រូវប្រមូលថ្ងៃនេះ/ស្អែក៖ ${names(who)} · ${riel(soonIn.reduce((a, s) => a + s.khr, 0))}`);
  }

  // 2. Depots we owe
  const vendName = (e: DigestInput["expenses"][number]) => i.vendors.find((v) => v.id === e.vendor_id)?.name ?? e.vendor ?? "ដេប៉ូ";
  const dueOut = i.expenses.filter((e) => !e.paid && e.due_date && e.due_date <= tomorrow);
  if (dueOut.length) {
    const late = dueOut.filter((e) => e.due_date! < today);
    const who = [...new Set(dueOut.map(vendName))];
    lines.push(`${late.length ? "🔴" : "📤"} ត្រូវបង់ដេប៉ូ${late.length ? " (មានហួសកំណត់)" : ""}៖ ${names(who)} · ${riel(dueOut.reduce((a, e) => a + e.amount_khr, 0))}`);
  }

  // 3. Payday
  const cycle = cycleFor(today, i.payrollStartDay);
  if (cycle.end === today || cycle.end === tomorrow) {
    const unpaid = i.workers.filter((w) => w.status === "active" && w.wage_type === "monthly"
      && (!w.start_date || w.start_date <= cycle.end)
      && !i.payments.some((p) => p.worker_id === w.id && p.wage_type === "monthly" && p.cycle_start === cycle.start));
    if (unpaid.length) lines.push(`💵 ${cycle.end === today ? "ថ្ងៃនេះ" : "ថ្ងៃស្អែក"}ជាថ្ងៃបើកប្រាក់ខែ — នៅ ${unpaid.length} នាក់មិនទាន់បង់ (${names(unpaid.map((w) => w.name))})`);
  }

  // 4. Budgets crossed since the last digest (so it's said once, not daily)
  const ym = today.slice(0, 7);
  for (const c of i.categories) {
    const budget = Number(c.monthly_budget ?? 0);
    if (!(budget > 0)) continue;
    const month = i.expenses.filter((e) => e.category === c.key && e.date.slice(0, 7) === ym);
    const now = month.reduce((a, e) => a + e.amount_khr, 0);
    const before = month.filter((e) => e.created_at <= i.since).reduce((a, e) => a + e.amount_khr, 0);
    if (now > budget && before <= budget) lines.push(`⚠️ ${c.name} លើសថវិកាខែនេះហើយ៖ ${riel(now)} / ${riel(budget)}`);
  }

  const url = lateIn.length || soonIn.length ? "/sales?tab=debts" : dueOut.length ? "/expenses?tab=settle" : "/";
  return { lines, tag: `daily-${today}`, url };
}
