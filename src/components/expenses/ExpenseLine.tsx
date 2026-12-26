import type { ReactNode } from "react";
import { FileText } from "lucide-react";
import { fmtCurrency } from "@/lib/currency";
import { fmtDate, fmtPeriod } from "@/lib/format";
import { C } from "@/lib/tokens";
import type { Expense } from "@/types/domain";

/** One recorded expense on a compact line, to compare against. */
export function ExpenseLine({ e, lead, title }: { e: Expense; lead?: ReactNode; title?: string }) {
  const detail = [e.invoiceNo && `#${e.invoiceNo}`, e.note].filter(Boolean).join(" · ");
  return (
    <div className="flex items-center gap-2.5 text-xs min-w-0">
      {lead}
      <div className="flex-1 min-w-0">
        <div className="font-semibold" style={{ color: C.ink }}>{title ? `${title} · ` : ""}{e.periodStart ? `សរុប ${fmtPeriod(e.periodStart, e.periodEnd)}` : fmtDate(e.date)}</div>
        <div className="text-[0.6875rem] break-words" style={{ color: C.inkSoft }}>
          {detail || "គ្មានលេខ គ្មានចំណាំ"}{e.receiptUrl && <FileText size={11} className="inline ml-1" aria-label="មានរូប" />}
        </div>
      </div>
      <b className="shrink-0" style={{ color: e.paid ? C.paid : C.owed }}>{fmtCurrency(e.amount, e.currency)}</b>
    </div>
  );
}
