import { useMemo } from "react";
import { BellRing, ArrowDownLeft, ArrowUpRight, Phone, CheckCircle2 } from "lucide-react";
import { customerDebts, dueColor, dueLabel, vendorDebts, type DebtGroup } from "@/lib/debt";
import { fmtTotals, type Totals } from "@/lib/currency";
import { fmtDate } from "@/lib/format";
import { C, tint } from "@/lib/tokens";
import type { Customer, Expense, Sale, Vendor } from "@/types/domain";

type Row = { dir: "in" | "out"; g: DebtGroup<Sale> | DebtGroup<Expense> };

const sum = (gs: { totals: Totals }[]): Totals => gs.reduce((t, g) => ({ KHR: t.KHR + g.totals.KHR, USD: t.USD + g.totals.USD }), { KHR: 0, USD: 0 });

/** Home-page reminder: who owes us, whom we owe, and what is due soon. */
export function DebtRemindersCard({
  sales, customers, expenses, vendors, showIn, showOut, onOpenIn, onOpenOut,
}: {
  sales: Sale[]; customers: Customer[]; expenses: Expense[]; vendors: Vendor[];
  showIn: boolean; showOut: boolean;
  onOpenIn: () => void; onOpenOut: () => void;
}) {
  const inGroups = useMemo(() => (showIn ? customerDebts(sales, customers) : []), [showIn, sales, customers]);
  const outGroups = useMemo(() => (showOut ? vendorDebts(expenses, vendors) : []), [showOut, expenses, vendors]);
  if (inGroups.length === 0 && outGroups.length === 0) return null;

  const urgent: Row[] = [
    ...inGroups.map((g) => ({ dir: "in" as const, g })),
    ...outGroups.map((g) => ({ dir: "out" as const, g })),
  ].filter((r) => r.g.state === "overdue" || r.g.state === "today" || r.g.state === "soon")
    .sort((a, b) => (a.g.earliestDue ?? "").localeCompare(b.g.earliestDue ?? ""))
    .slice(0, 5);
  const overdueCount = [...inGroups, ...outGroups].filter((g) => g.state === "overdue").length;

  return (
    <div className="rounded-2xl p-4" style={{ background: C.card, border: `1px solid ${overdueCount ? tint(C.red, 30) : C.line}` }}>
      <div className="flex items-center gap-2 mb-3">
        <BellRing size={16} color={overdueCount ? C.red : C.green} />
        <span className="text-sm font-semibold" style={{ color: C.green }}>រំលឹកបំណុល</span>
        {overdueCount > 0 && <span className="ml-auto rounded-full px-2 py-0.5 text-[0.6875rem] font-bold" style={{ background: C.red, color: C.onAccent }}>ហួសកំណត់ {overdueCount}</span>}
      </div>

      <div className={`grid gap-2 mb-3 ${showIn && showOut ? "grid-cols-2" : "grid-cols-1"}`}>
        {showIn && (
          <button onClick={onOpenIn} className="rounded-xl p-2.5 text-left" style={{ background: tint(C.greenMid, 10) }}>
            <div className="flex items-center gap-1 text-[0.65625rem]" style={{ color: C.inkSoft }}><ArrowDownLeft size={12} color={C.greenMid} /> ត្រូវប្រមូលពីអតិថិជន</div>
            <div className="text-sm font-bold mt-0.5" style={{ color: C.greenMid }}>{fmtTotals(sum(inGroups))}</div>
            <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>{inGroups.length} នាក់</div>
          </button>
        )}
        {showOut && (
          <button onClick={onOpenOut} className="rounded-xl p-2.5 text-left" style={{ background: tint(C.red, 9) }}>
            <div className="flex items-center gap-1 text-[0.65625rem]" style={{ color: C.inkSoft }}><ArrowUpRight size={12} color={C.red} /> យើងត្រូវបង់ដេប៉ូ</div>
            <div className="text-sm font-bold mt-0.5" style={{ color: C.red }}>{fmtTotals(sum(outGroups))}</div>
            <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>{outGroups.length} កន្លែង</div>
          </button>
        )}
      </div>

      {urgent.length === 0 ? (
        <div className="flex items-center gap-1.5 text-[0.6875rem]" style={{ color: C.greenMid }}><CheckCircle2 size={13} /> គ្មានបំណុលហួសកំណត់ ឬជិតដល់ថ្ងៃទេ</div>
      ) : (
        <div className="space-y-2">
          <div className="text-[0.6875rem] font-semibold" style={{ color: C.ink }}>ត្រូវតាមដានឥឡូវ</div>
          {urgent.map(({ dir, g }) => (
            <div key={dir + g.key} className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ background: tint(dir === "in" ? C.greenMid : C.red, 12) }}>
                {dir === "in" ? <ArrowDownLeft size={14} color={C.greenMid} /> : <ArrowUpRight size={14} color={C.red} />}
              </div>
              <button onClick={dir === "in" ? onOpenIn : onOpenOut} className="flex-1 min-w-0 text-left">
                <div className="text-xs font-semibold truncate" style={{ color: C.ink }}>
                  {dir === "in" ? `${g.name} ជំពាក់យើង` : `យើងជំពាក់ ${g.name}`}
                </div>
                <div className="text-[0.65625rem]" style={{ color: C.inkSoft }}>
                  <b style={{ color: dir === "in" ? C.greenMid : C.red }}>{fmtTotals(g.totals)}</b>
                  {" · "}<span style={{ color: dueColor(g.state), fontWeight: 600 }}>{dueLabel(g.earliestDue)}</span>
                  {g.earliestDue && <> ({fmtDate(g.earliestDue)})</>}
                </div>
              </button>
              {g.phone && (
                <a href={`tel:${g.phone.replace(/\s+/g, "")}`} aria-label={`ហៅ ${g.name}`} className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ background: C.bgAlt }}>
                  <Phone size={14} color={C.green} />
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
