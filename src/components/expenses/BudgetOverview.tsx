import { useState } from "react";
import { Target, AlertTriangle, ChevronRight } from "lucide-react";
import type { BudgetRow, BudgetState, BudgetStatus } from "@/lib/budget";
import { fmtCurrency } from "@/lib/currency";
import { KH_MONTHS } from "@/lib/format";
import { C, tint } from "@/lib/tokens";

const toneOf = (s: BudgetState) => (s === "over" ? C.red : s === "near" ? C.goldDeep : C.greenMid);

function Bar({ pct, state, pace }: { pct: number; state: BudgetState; pace: number }) {
  return (
    <div className="relative h-2 rounded-full" style={{ background: C.bgAlt }}>
      <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, pct * 100)}%`, background: toneOf(state) }} />
      {pace > 0 && pace < 1 && (
        <div className="absolute -top-0.5 -bottom-0.5 w-0.5 rounded" title="ល្បឿនខែ" style={{ left: `${pace * 100}%`, background: C.ink, opacity: 0.45 }} />
      )}
    </div>
  );
}

function Line({ r, pace }: { r: BudgetRow; pace: number }) {
  const left = r.budget - r.spent;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-[0.6875rem] mb-1">
        <span className="font-semibold truncate" style={{ color: C.ink }}>{r.name}</span>
        <span className="shrink-0" style={{ color: toneOf(r.state), fontWeight: 600 }}>
          {fmtCurrency(r.spent, "KHR")} <span style={{ color: C.inkSoft, fontWeight: 400 }}>/ {fmtCurrency(r.budget, "KHR")}</span>
        </span>
      </div>
      <Bar pct={r.pct} state={r.state} pace={pace} />
      <div className="text-[0.6875rem] mt-0.5" style={{ color: r.state === "over" ? C.red : C.inkSoft }}>
        {r.state === "over" ? `លើសថវិកា ${fmtCurrency(-left, "KHR")}` : `នៅសល់ ${fmtCurrency(left, "KHR")} · ប្រើ ${Math.round(r.pct * 100)}%`}
      </div>
    </div>
  );
}

/**
 * Budget vs actual for one month. `compact` (Home) shows the total and
 * only the categories that are near or over; the full version lists all.
 */
export function BudgetOverview({ status, compact, onOpen, onEdit }: { status: BudgetStatus; compact?: boolean; onOpen?: () => void; onEdit?: () => void }) {
  const [showAll, setShowAll] = useState(false);
  const { rows, totalBudget, totalSpent, pace } = status;
  if (rows.length === 0) return null;

  const totalPct = totalBudget > 0 ? totalSpent / totalBudget : 0;
  const totalState: BudgetState = totalPct > 1 ? "over" : totalPct >= 0.8 ? "near" : "ok";
  const flagged = rows.filter((r) => r.state !== "ok");
  const list = compact ? flagged : showAll ? rows : rows.slice(0, 6);
  const [y, m] = status.ym.split("-").map(Number);
  const aheadOfPace = pace > 0 && pace < 1 && totalPct > pace + 0.1;

  return (
    <div className="rounded-2xl p-4" style={{ background: C.card, border: `1px solid ${flagged.some((r) => r.state === "over") ? tint(C.red, 30) : C.line}` }}>
      <div className="flex items-center gap-2 mb-3">
        <Target size={16} color={C.green} />
        <span className="text-sm font-semibold" style={{ color: C.green }}>ថវិកា {KH_MONTHS[m - 1]} {y}</span>
        {onEdit && <button onClick={onEdit} className="ml-auto text-[0.6875rem] font-semibold" style={{ color: C.greenMid }}>កែថវិកា</button>}
      </div>

      <div className="flex items-baseline justify-between mb-1">
        <span className="text-[0.6875rem]" style={{ color: C.inkSoft }}>ចំណាយ / ថវិកាសរុប</span>
        <span className="text-sm font-bold" style={{ color: toneOf(totalState) }}>
          {fmtCurrency(totalSpent, "KHR")} <span className="text-[0.6875rem] font-normal" style={{ color: C.inkSoft }}>/ {fmtCurrency(totalBudget, "KHR")}</span>
        </span>
      </div>
      <Bar pct={totalPct} state={totalState} pace={pace} />
      <div className="flex justify-between text-[0.6875rem] mt-1 mb-3" style={{ color: C.inkSoft }}>
        <span>ប្រើ {Math.round(totalPct * 100)}%{pace > 0 && pace < 1 ? ` · ខែកន្លងទៅ ${Math.round(pace * 100)}%` : ""}</span>
        {status.unbudgetedSpent > 0 && <span>គ្មានថវិកា៖ {fmtCurrency(status.unbudgetedSpent, "KHR")}</span>}
      </div>

      {aheadOfPace && (
        <div className="flex gap-2 rounded-xl p-2.5 mb-3 text-[0.6875rem]" style={{ background: tint(C.gold, 18), color: C.brown }}>
          <AlertTriangle size={14} className="shrink-0 mt-0.5" color={C.goldDeep} />
          <span>ចំណាយលឿនជាងល្បឿនខែ — បើបន្តបែបនេះ នឹងលើសថវិកាមុនចុងខែ</span>
        </div>
      )}

      {compact && flagged.length === 0 ? (
        <div className="text-[0.6875rem]" style={{ color: C.greenMid }}>✓ គ្រប់ប្រភេទនៅក្នុងថវិកា</div>
      ) : (
        <div className="space-y-3">
          {compact && <div className="text-[0.6875rem] font-semibold" style={{ color: C.ink }}>ជិត ឬលើសថវិកា</div>}
          {list.map((r) => <Line key={r.key} r={r} pace={pace} />)}
        </div>
      )}

      {!compact && rows.length > 6 && (
        <button onClick={() => setShowAll(!showAll)} className="mt-2 text-[0.6875rem] font-semibold" style={{ color: C.greenMid }}>
          {showAll ? "បង្ហាញតិចវិញ" : `+ មើល ${rows.length - 6} ប្រភេទទៀត`}
        </button>
      )}
      {onOpen && (
        <button onClick={onOpen} className="w-full mt-3 flex items-center justify-center gap-1 rounded-xl py-2 text-[0.6875rem] font-semibold" style={{ background: C.bgAlt, color: C.green }}>
          មើលចំណាយ <ChevronRight size={13} />
        </button>
      )}
    </div>
  );
}
