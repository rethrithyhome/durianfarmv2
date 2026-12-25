import { useState } from "react";
import { Wallet, CalendarClock, AlertTriangle, CheckCircle2, ChevronRight } from "lucide-react";
import { fmtCurrency } from "@/lib/currency";
import { fmtDate } from "@/lib/format";
import type { PayrollSummary } from "@/lib/payroll";
import { C, tint } from "@/lib/tokens";
import type { Worker } from "@/types/domain";

type Item = { worker: Worker; amount: number; amountKhr: number; detail: string; tone: string; late?: boolean };

const initials = (name: string) => name.trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join("");

function Avatar({ w }: { w: Worker }) {
  return w.photo
    ? <img src={w.photo} alt="" className="w-8 h-8 rounded-full object-cover shrink-0" />
    : <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-[0.6875rem] font-bold" style={{ background: tint(C.greenMid, 14), color: C.greenMid }}>{initials(w.name)}</div>;
}

/** Home-page payroll overview: what is owed, to whom, and when payday is. */
export function PayrollCard({ summary, onOpen }: { summary: PayrollSummary; onOpen: () => void }) {
  const [showAll, setShowAll] = useState(false);
  const { cycle, daysToPayday, salaries, daily } = summary;

  const salaryWorkers = salaries.filter((r) => r.amount > 0 || r.paid);
  const paidCount = salaryWorkers.filter((r) => r.paid).length;
  const missed = salaries.filter((r) => r.missedPrev);

  const items: Item[] = ([
    ...missed.map((r) => ({
      worker: r.worker, amount: r.missedPrev!.amount, amountKhr: r.missedPrev!.amountKhr,
      detail: `ប្រាក់ខែ ${r.missedPrev!.cycle.label} — មិនទាន់បង់!`, tone: C.red, late: true,
    })),
    ...salaries.filter((r) => !r.paid && r.amount > 0).map((r) => ({
      worker: r.worker, amount: r.amount, amountKhr: r.amountKhr,
      detail: `ប្រាក់ខែ${r.fraction < 1 ? ` (${Math.round(r.fraction * 100)}% នៃខួប)` : ""}`, tone: C.goldDeep,
    })),
    ...daily.map((r) => ({
      worker: r.worker, amount: r.amount, amountKhr: r.amountKhr,
      detail: `ប្រាក់ថ្ងៃ · ${r.days} ថ្ងៃ${r.worker.dailyRateMode !== "daily" ? ` · ${r.hours} ម៉ោង` : ""} · តាំងពី ${fmtDate(r.oldest)}`, tone: C.blue,
    })),
  ] as Item[]).sort((a, b) => Number(!!b.late) - Number(!!a.late) || b.amountKhr - a.amountKhr);

  const shown = showAll ? items : items.slice(0, 5);
  const nothingDue = summary.totalDueKhr <= 0;
  const paydayText = daysToPayday === 0 ? "ថ្ងៃបើកប្រាក់ខែ គឺថ្ងៃនេះ" : daysToPayday === 1 ? "បើកប្រាក់ខែ ថ្ងៃស្អែក" : `នៅ ${daysToPayday} ថ្ងៃ ដល់ថ្ងៃបើកប្រាក់ខែ`;

  return (
    <div className="rounded-2xl p-4" style={{ background: C.card, border: `1px solid ${missed.length ? tint(C.red, 30) : C.line}` }}>
      <div className="flex items-center gap-2 mb-3">
        <Wallet size={16} color={C.green} />
        <span className="text-sm font-semibold" style={{ color: C.green }}>ប្រាក់ឈ្នួល</span>
        <span className="text-[0.6875rem]" style={{ color: C.inkSoft }}>· ខួប {cycle.label}</span>
      </div>

      {/* Total + payday */}
      <div className="rounded-xl p-3 mb-3" style={{ background: tint(nothingDue ? C.greenMid : C.gold, nothingDue ? 10 : 18) }}>
        <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>ត្រូវបង់សរុប (មិនទាន់បង់)</div>
        <div className="text-2xl font-bold leading-tight" style={{ color: nothingDue ? C.greenMid : C.goldDeep }}>{fmtCurrency(summary.totalDueKhr, "KHR")}</div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-[0.6875rem]" style={{ color: C.inkSoft }}>
          <span className="flex items-center gap-1"><CalendarClock size={12} /> {paydayText} ({fmtDate(cycle.end)})</span>
          {summary.paidThisCycleKhr > 0 && <span>បានបង់ខួបនេះ {fmtCurrency(summary.paidThisCycleKhr, "KHR")}</span>}
        </div>
      </div>

      {/* Monthly vs daily */}
      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className="rounded-xl p-2.5" style={{ background: C.bgAlt }}>
          <div className="text-[0.65625rem]" style={{ color: C.inkSoft }}>ប្រាក់ខែ · {salaryWorkers.length} នាក់</div>
          <div className="text-sm font-bold" style={{ color: C.ink }}>{fmtCurrency(summary.salaryDueKhr, "KHR")}</div>
          {salaryWorkers.length > 0 && (
            <>
              <div className="h-1.5 rounded-full mt-1.5 overflow-hidden" style={{ background: tint(C.goldDeep, 18) }}>
                <div className="h-full rounded-full" style={{ width: `${(paidCount / salaryWorkers.length) * 100}%`, background: C.greenMid }} />
              </div>
              <div className="text-[0.625rem] mt-0.5" style={{ color: C.inkSoft }}>បង់រួច {paidCount}/{salaryWorkers.length} នាក់</div>
            </>
          )}
        </div>
        <div className="rounded-xl p-2.5" style={{ background: C.bgAlt }}>
          <div className="text-[0.65625rem]" style={{ color: C.inkSoft }}>ប្រាក់ថ្ងៃ · {daily.length} នាក់ជំពាក់</div>
          <div className="text-sm font-bold" style={{ color: C.ink }}>{fmtCurrency(summary.dailyDueKhr, "KHR")}</div>
          <div className="text-[0.625rem] mt-1.5" style={{ color: C.inkSoft }}>
            {daily.length ? `សរុប ${daily.reduce((s, r) => s + r.days, 0)} ថ្ងៃមិនទាន់បង់` : "បង់អស់ហើយ ✓"}
          </div>
        </div>
      </div>

      {missed.length > 0 && (
        <div className="flex gap-2 rounded-xl p-2.5 mb-3 text-[0.6875rem]" style={{ background: tint(C.red, 9), color: C.red }}>
          <AlertTriangle size={14} className="shrink-0 mt-0.5" />
          <span>ប្រាក់ខែខួបមុនរបស់ {missed.map((r) => r.worker.name).join(", ")} មិនទាន់បានបង់ទេ</span>
        </div>
      )}

      {/* Who is owed */}
      {items.length === 0 ? (
        <div className="flex items-center gap-1.5 text-[0.6875rem] mb-1" style={{ color: C.greenMid }}><CheckCircle2 size={13} /> បានបង់ប្រាក់ឈ្នួលគ្រប់គ្នាហើយ</div>
      ) : (
        <div className="space-y-2">
          <div className="text-[0.6875rem] font-semibold" style={{ color: C.ink }}>អ្នកដែលត្រូវបង់</div>
          {shown.map((it, i) => (
            <div key={it.worker.id + i} className="flex items-center gap-2.5">
              <Avatar w={it.worker} />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold truncate" style={{ color: C.ink }}>{it.worker.name}</div>
                <div className="text-[0.65625rem] truncate" style={{ color: it.late ? C.red : C.inkSoft, fontWeight: it.late ? 600 : 400 }}>{it.detail}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs font-bold" style={{ color: it.tone }}>{fmtCurrency(it.amount, it.worker.wageCurrency)}</div>
                {it.worker.wageCurrency === "USD" && <div className="text-[0.59375rem]" style={{ color: C.inkSoft }}>≈ {fmtCurrency(it.amountKhr, "KHR")}</div>}
              </div>
            </div>
          ))}
          {items.length > 5 && (
            <button onClick={() => setShowAll(!showAll)} className="text-[0.6875rem] font-semibold" style={{ color: C.greenMid }}>
              {showAll ? "បង្ហាញតិចវិញ" : `+ មើល ${items.length - 5} នាក់ទៀត`}
            </button>
          )}
        </div>
      )}

      <button onClick={onOpen} className="w-full mt-3 flex items-center justify-center gap-1 rounded-xl py-2.5 text-xs font-bold" style={{ background: nothingDue ? C.bgAlt : "var(--grad-primary)", color: nothingDue ? C.green : "#fff" }}>
        ទៅទំព័របង់ប្រាក់ឈ្នួល <ChevronRight size={14} />
      </button>
    </div>
  );
}
