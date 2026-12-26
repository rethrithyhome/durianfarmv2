import { CheckCircle2, Eye, Trash2 } from "lucide-react";
import { SheetModal } from "@/components/ui/SheetModal";
import { Badge } from "@/components/ui/primitives";
import { DUP_LABEL, type duplicatePairs } from "@/lib/duplicates";
import { C } from "@/lib/tokens";
import type { Expense } from "@/types/domain";
import { ExpenseLine } from "./ExpenseLine";

/** Suspicious pairs already recorded: compare, then delete one or clear them. */
export function DuplicateReview({ pairs, vendorName, categoryLabel, onView, onDelete, onDifferent, onClose }: {
  pairs: ReturnType<typeof duplicatePairs>;
  vendorName: (e: Expense) => string;
  categoryLabel: (key: string) => string;
  onView: (e: Expense) => void;
  onDelete?: (e: Expense) => void;
  onDifferent: (a: Expense, b: Expense) => void;
  onClose: () => void;
}) {
  return (
    <SheetModal title={`សង្ស័យស្ទួន (${pairs.length})`} onClose={onClose}>
      {pairs.length === 0 ? (
        <div className="flex flex-col items-center text-center py-6 gap-2 text-sm" style={{ color: C.ink }}>
          <CheckCircle2 size={36} color={C.paid} /> គ្មានចំណាយសង្ស័យស្ទួនទេ
        </div>
      ) : (
        <>
          <p className="text-xs mb-3" style={{ color: C.inkSoft }}>សូមផ្ទៀងជាមួយវិក្កយបត្រ មុនពេលលុប។</p>
          <div className="space-y-3">
            {pairs.map(({ a, b, reason }) => (
              <section key={`${a.id}-${b.id}`} className="rounded-2xl p-3" style={{ border: `1px solid ${C.line}`, background: C.bgAlt }}>
                <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
                  <b className="text-xs" style={{ color: C.ink }}>{vendorName(a) || "គ្មានអ្នកលក់/ដេប៉ូ"}</b>
                  <Badge label={DUP_LABEL[reason]} color={reason === "invoice" ? C.red : C.goldDeep} />
                </div>
                {[a, b].map((e) => (
                  <div key={e.id} className="rounded-xl p-2.5 mb-2" style={{ background: C.card }}>
                    <ExpenseLine e={e} title={categoryLabel(e.category)} />
                    <div className="flex justify-end gap-1 mt-1 -mb-1 text-[0.6875rem] font-semibold">
                      <button onClick={() => onView(e)} className="min-h-10 px-3 flex items-center gap-1.5" style={{ color: C.greenMid }}><Eye size={14} /> មើល</button>
                      {onDelete && <button onClick={() => onDelete(e)} className="min-h-10 px-3 flex items-center gap-1.5" style={{ color: C.red }}><Trash2 size={14} /> លុប</button>}
                    </div>
                  </div>
                ))}
                <button onClick={() => onDifferent(a, b)} className="w-full min-h-11 rounded-xl text-xs font-semibold" style={{ background: C.card, border: `1px solid ${C.line}`, color: C.ink }}>មិនស្ទួនទេ — ទុកទាំងពីរ</button>
              </section>
            ))}
          </div>
        </>
      )}
    </SheetModal>
  );
}
