import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, TrendingUp, TrendingDown, Info } from "lucide-react";
import { fmtCurrency } from "@/lib/currency";
import { KH_MONTHS, localISO } from "@/lib/format";
import { emptyMonth, profitByMonth, shiftYm, ymOf } from "@/lib/profit";
import { C, tint } from "@/lib/tokens";
import type { Expense, Sale } from "@/types/domain";

const monthName = (ym: string, withYear = true) => {
  const [y, m] = ym.split("-").map(Number);
  return withYear ? `${KH_MONTHS[m - 1]} ${y}` : KH_MONTHS[m - 1];
};

/** Short riel amount for chart labels: 2.8M, 450K. */
function compact(v: number): string {
  const a = Math.abs(v), sign = v < 0 ? "-" : "";
  if (a >= 1e6) return `${sign}${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1)}M`;
  if (a >= 1e3) return `${sign}${Math.round(a / 1e3)}K`;
  return `${sign}${Math.round(a)}`;
}

export function MonthlyProfitCard({
  sales, expenses, categoryLabel, payrollDueKhr, onOpenReport,
}: {
  sales: Sale[];
  expenses: Expense[];
  categoryLabel: (key: string) => string;
  /** Wages earned but not yet paid out (only known for the current month). */
  payrollDueKhr?: number;
  onOpenReport?: () => void;
}) {
  const thisYm = ymOf(localISO(new Date()));
  const [ym, setYm] = useState(thisYm);
  const byMonth = useMemo(() => profitByMonth(sales, expenses), [sales, expenses]);
  const at = (k: string) => byMonth.get(k) ?? emptyMonth(k);

  const [details, setDetails] = useState(false);
  const year = { revenue: 0, expense: 0, profit: 0 };
  for (const m of byMonth.values()) if (m.ym.startsWith(ym.slice(0, 4))) { year.revenue += m.revenue; year.expense += m.expense; year.profit += m.profit; }

  const cur = at(ym);
  const prev = at(shiftYm(ym, -1));
  const diff = cur.profit - prev.profit;
  const hasPrev = prev.revenue !== 0 || prev.expense !== 0;
  const isThisMonth = ym === thisYm;
  const good = cur.profit >= 0;

  // Six months ending at the selected one, for the little bar chart.
  const strip = Array.from({ length: 6 }, (_, i) => at(shiftYm(ym, i - 5)));
  const maxAbs = Math.max(1, ...strip.map((m) => Math.abs(m.profit)));
  const anyNegative = strip.some((m) => m.profit < 0);

  const topCats = cur.byCategory.slice(0, 3);
  const expenseShare = cur.revenue > 0 ? Math.min(100, (cur.expense / cur.revenue) * 100) : cur.expense > 0 ? 100 : 0;
  const due = isThisMonth && payrollDueKhr && payrollDueKhr > 0 ? payrollDueKhr : 0;

  return (
    <div className="rounded-2xl p-4" style={{ background: C.card, border: `1px solid ${C.line}` }}>
      {/* Header + month switcher */}
      <div className="flex items-center justify-between mb-3">
        <div className="text-sm font-semibold" style={{ color: C.green }}>ចំណេញប្រចាំខែ</div>
        <div className="flex items-center gap-1">
          <button aria-label="ខែមុន" onClick={() => setYm(shiftYm(ym, -1))} className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: C.bgAlt }}><ChevronLeft size={15} color={C.green} /></button>
          <div className="text-xs font-semibold min-w-[84px] text-center" style={{ color: C.ink }}>{monthName(ym)}</div>
          <button aria-label="ខែបន្ទាប់" disabled={isThisMonth} onClick={() => setYm(shiftYm(ym, 1))} className="w-10 h-10 rounded-full flex items-center justify-center disabled:opacity-30" style={{ background: C.bgAlt }}><ChevronRight size={15} color={C.green} /></button>
        </div>
      </div>

      {/* Profit */}
      <div className="rounded-xl p-3 mb-3" style={{ background: tint(good ? C.greenMid : C.red, 10) }}>
        <div className="text-[0.6875rem] mb-0.5" style={{ color: C.inkSoft }}>{good ? "ចំណេញ" : "ខាត"}{isThisMonth ? " (ខែនេះ ដល់ថ្ងៃនេះ)" : ""}</div>
        <div className="text-2xl font-bold leading-tight" style={{ color: good ? C.greenMid : C.red }}>{fmtCurrency(Math.abs(cur.profit), "KHR")}</div>
        {hasPrev && (
          <div className="flex items-center gap-1 text-[0.6875rem] mt-1" style={{ color: diff >= 0 ? C.greenMid : C.red }}>
            {diff >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
            {diff >= 0 ? "ល្អជាង" : "ទាបជាង"}ខែ{monthName(shiftYm(ym, -1), false)} {fmtCurrency(Math.abs(diff), "KHR")}
          </div>
        )}
      </div>

      {/* Revenue vs costs */}
      <div className="grid grid-cols-2 gap-2 mb-2">
        <div>
          <div className="text-[0.65625rem]" style={{ color: C.inkSoft }}>ចំណូល{cur.sales ? ` · ${cur.sales} ដង` : ""}</div>
          <div className="text-sm font-bold" style={{ color: C.greenMid }}>{fmtCurrency(cur.revenue, "KHR")}</div>
        </div>
        <div className="text-right">
          <div className="text-[0.65625rem]" style={{ color: C.inkSoft }}>ចំណាយ (រួមប្រាក់ឈ្នួលបានបង់)</div>
          <div className="text-sm font-bold" style={{ color: C.red }}>{fmtCurrency(cur.expense, "KHR")}</div>
        </div>
      </div>
      <div className="h-2 rounded-full overflow-hidden mb-1" style={{ background: tint(C.greenMid, 25) }} title="ចំណាយធៀបនឹងចំណូល">
        <div className="h-full rounded-full" style={{ width: `${expenseShare}%`, background: C.red }} />
      </div>
      <div className="text-[0.6875rem] mb-3" style={{ color: C.inkSoft }}>
        {cur.revenue > 0 ? `ចំណាយស្មើ ${Math.round((cur.expense / cur.revenue) * 100)}% នៃចំណូល` : cur.expense > 0 ? "មិនទាន់មានចំណូលខែនេះ" : "មិនទាន់មានទិន្នន័យ"}
      </div>

      {due > 0 && (
        <div className="flex gap-2 rounded-xl p-2.5 text-[0.6875rem] mb-3" style={{ background: tint(C.gold, 18), color: C.brown }}>
          <Info size={14} className="shrink-0 mt-0.5" color={C.goldDeep} />
          <span>ប្រាក់ឈ្នួលមិនទាន់បង់ {fmtCurrency(due, "KHR")} មិនទាន់គិតក្នុងចំណាយទេ — បើបង់ ចំណេញខែនេះនឹងនៅ <b>{fmtCurrency(cur.profit - due, "KHR")}</b></span>
        </div>
      )}

      {/* The year so far */}
      <div className="flex items-center justify-between gap-2 pt-2.5 text-[0.6875rem]" style={{ borderTop: `1px solid ${C.line}`, color: C.inkSoft }}>
        <span>{year.profit >= 0 ? "ចំណេញ" : "ខាត"}ឆ្នាំ {ym.slice(0, 4)}</span>
        <b className="text-sm" style={{ color: year.profit >= 0 ? C.greenMid : C.red }}>{fmtCurrency(Math.abs(year.profit), "KHR")}</b>
      </div>
      <div className="flex items-center justify-between gap-2 text-[0.6875rem] mt-0.5" style={{ color: C.inkSoft }}>
        <span>ចំណូល {fmtCurrency(year.revenue, "KHR")}</span><span>ចំណាយ {fmtCurrency(year.expense, "KHR")}</span>
      </div>

      <button onClick={() => setDetails(!details)} aria-expanded={details} className="w-full min-h-11 mt-1 flex items-center justify-between text-xs font-semibold" style={{ color: C.ink }}>
        ចំណាយធំៗ និង ៦ ខែចុងក្រោយ
        <ChevronRight size={15} color={C.inkSoft} className={`transition-transform ${details ? "rotate-90" : ""}`} />
      </button>

      {details && <>
      {/* Where the money went */}
      {topCats.length > 0 && (
        <div className="space-y-1.5 mb-3">
          <div className="text-[0.6875rem] font-semibold" style={{ color: C.ink }}>ចំណាយធំៗ</div>
          {topCats.map((c) => (
            <div key={c.key}>
              <div className="flex justify-between text-[0.6875rem]" style={{ color: C.ink }}>
                <span className="truncate">{categoryLabel(c.key)}</span>
                <span className="font-semibold shrink-0 ml-2">{fmtCurrency(c.total, "KHR")}</span>
              </div>
              <div className="h-1.5 rounded-full mt-0.5" style={{ background: C.bgAlt }}>
                <div className="h-full rounded-full" style={{ width: `${(c.total / cur.expense) * 100}%`, background: C.goldDeep }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Last six months */}
      <div className="text-[0.6875rem] font-semibold mb-1.5" style={{ color: C.ink }}>៦ ខែចុងក្រោយ</div>
      <div className="grid grid-cols-6 gap-1.5 items-end">
        {strip.map((m) => {
          const h = (Math.abs(m.profit) / maxAbs) * 100;
          const pos = m.profit >= 0;
          const sel = m.ym === ym;
          return (
            <button key={m.ym} onClick={() => setYm(m.ym)} className="flex flex-col items-center rounded-lg pt-1 pb-0.5" style={{ background: sel ? tint(C.green, 10) : "transparent" }}>
              <div className="text-[0.6875rem] font-semibold mb-0.5" style={{ color: pos ? C.greenMid : C.red }}>{m.profit === 0 ? "–" : compact(m.profit)}</div>
              <div className="w-full flex flex-col" style={{ height: anyNegative ? 64 : 48 }}>
                <div className="flex-1 flex items-end justify-center">
                  {pos && <div className="w-3/5 rounded-t" style={{ height: `${h}%`, minHeight: m.profit ? 2 : 0, background: sel ? C.greenMid : tint(C.greenMid, 55) }} />}
                </div>
                {anyNegative && (
                  <div className="flex-1 flex items-start justify-center" style={{ borderTop: `1px solid ${C.line}` }}>
                    {!pos && <div className="w-3/5 rounded-b" style={{ height: `${h}%`, minHeight: 2, background: sel ? C.red : tint(C.red, 55) }} />}
                  </div>
                )}
              </div>
              <div className="text-[0.6875rem] mt-0.5" style={{ color: sel ? C.green : C.inkSoft, fontWeight: sel ? 700 : 400 }}>{monthName(m.ym, false)}</div>
            </button>
          );
        })}
      </div>
      </>}

      {onOpenReport && (
        <button onClick={onOpenReport} className="w-full mt-2 rounded-xl min-h-11 text-xs font-semibold" style={{ background: C.bgAlt, color: C.green }}>
          មើលតារាងចំណេញ ១២ ខែ →
        </button>
      )}
    </div>
  );
}
