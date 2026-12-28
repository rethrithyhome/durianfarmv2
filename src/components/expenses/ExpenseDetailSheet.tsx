import { Calendar, Store, FileText, ExternalLink, Pencil, Trash2, TreePine, Hash, Phone, Printer, Stamp } from "lucide-react";
import { SheetModal } from "@/components/ui/SheetModal";
import { PayBadge } from "@/components/ui/primitives";
import { fmtCurrency } from "@/lib/currency";
import { fmtDate, fmtPeriod } from "@/lib/format";
import { canStamp, isPdf, receiptsOf } from "@/lib/receipts";
import { can } from "@/lib/permissions";
import { C, tint } from "@/lib/tokens";
import type { Expense, Role, Tree, Vendor } from "@/types/domain";

export function ExpenseDetailSheet({
  side, expense, role, trees, vendors, categoryLabel, onClose, onEdit, onDelete, onShowVendor, onPrintReceipt, stamped, stampMore, onStamp, onShowStamped,
}: {
  side?: boolean;
  expense: Expense;
  role: Role;
  trees: Tree[];
  vendors: Vendor[];
  categoryLabel: (key: string) => string;
  onShowVendor?: (vendorId: string) => void;
  onPrintReceipt?: () => void;
  /** A stamped "paid" copy of this receipt is already kept in the app. */
  stamped?: boolean;
  /** Pages were added after stamping, so not all of them carry the stamp. */
  stampMore?: boolean;
  onStamp?: () => void;
  onShowStamped?: () => void;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const tree = trees.find((t) => t.id === expense.treeId);
  const vendor = vendors.find((v) => v.id === expense.vendorId);
  const vendorName = vendor?.name ?? expense.vendor;
  const receipts = receiptsOf(expense);

  return (
    <SheetModal title="ព័ត៌មានចំណាយ" onClose={onClose} side={side}>
      <div className="flex items-center gap-3 mb-4">
        <div className="w-12 h-12 rounded-full flex items-center justify-center shrink-0" style={{ background: tint(expense.paid ? C.paid : C.owed, 12) }}>
          <FileText size={20} color={expense.paid ? C.paid : C.owed} />
        </div>
        <div className="min-w-0">
          <div className="text-base font-bold" style={{ color: C.green }}>{categoryLabel(expense.category)}</div>
          <div className="text-lg font-bold" style={{ color: expense.paid ? C.paid : C.owed }}>{fmtCurrency(expense.amount, expense.currency)}</div>
        </div>
        <div className="ml-auto">
          <PayBadge paid={expense.paid} />
        </div>
      </div>

      <div className="space-y-2.5 mb-4">
        <div className="flex items-center gap-2.5 text-xs" style={{ color: C.ink }}><Calendar size={14} color={C.inkSoft} /> {expense.periodStart ? `កត់សរុប ${fmtPeriod(expense.periodStart, expense.periodEnd)}` : fmtDate(expense.date)}</div>
        {expense.paid && expense.paidDate && (
          <div className="flex items-center gap-2.5 text-xs" style={{ color: C.ink }}><Calendar size={14} color={C.inkSoft} /> ទូទាត់ថ្ងៃ {fmtDate(expense.paidDate)}</div>
        )}
        {vendorName && (
          <div className="flex items-center gap-2.5 text-xs" style={{ color: C.ink }}>
            <Store size={14} color={C.inkSoft} />
            {vendor && onShowVendor
              ? <button onClick={() => onShowVendor(vendor.id)} className="font-semibold underline" style={{ color: C.greenMid }}>{vendorName}</button>
              : vendorName}
          </div>
        )}
        {vendor?.phone && (
          <a href={`tel:${vendor.phone}`} className="flex items-center gap-2.5 text-xs" style={{ color: C.greenMid }}><Phone size={14} color={C.inkSoft} /> {vendor.phone}</a>
        )}
        {expense.invoiceNo && (
          <div className="flex items-center gap-2.5 text-xs" style={{ color: C.ink }}><Hash size={14} color={C.inkSoft} /> វិក័យបត្រលេខ <b>{expense.invoiceNo}</b></div>
        )}
        {tree && (
          <div className="flex items-center gap-2.5 text-xs" style={{ color: C.ink }}><TreePine size={14} color={C.inkSoft} /> ភ្ជាប់ជាមួយដើម {tree.code}</div>
        )}
      </div>

      {receipts.length > 1 ? (
        <div className="mb-4">
          <div className="text-[0.6875rem] mb-1.5" style={{ color: C.inkSoft }}>វិក័យបត្រ {receipts.length} សន្លឹក — ចុចដើម្បីបើកមើល</div>
          <div className="grid grid-cols-3 gap-2">
            {receipts.map((r, i) => (
              <a key={r.url} href={r.url} target="_blank" rel="noreferrer" aria-label={`សន្លឹកទី ${i + 1}`} className="relative aspect-[3/4] rounded-xl overflow-hidden flex items-center justify-center" style={{ background: C.bgAlt, border: `1px solid ${C.line}` }}>
                {isPdf(r) ? <FileText size={24} color={C.red} /> : <img src={r.url} alt="" loading="lazy" className="w-full h-full object-cover" />}
                <span className="absolute bottom-1 left-1 rounded-full px-2 py-0.5 text-[0.6875rem] font-bold" style={{ background: "rgba(0,0,0,0.6)", color: "#fff" }}>{i + 1}</span>
              </a>
            ))}
          </div>
        </div>
      ) : receipts[0] ? (
        <a href={receipts[0].url} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 rounded-xl p-3 mb-4" style={{ background: tint(C.red, 8), border: `1px solid ${tint(C.red, 20)}` }}>
          <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style={{ background: tint(C.red, 15) }}><FileText size={17} color={C.red} /></div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-medium truncate" style={{ color: C.ink }}>{receipts[0].name ?? "វិក័យបត្រ/បង្កាន់ដៃ"}</div>
            <div className="text-[0.65625rem] flex items-center gap-1" style={{ color: C.greenMid }}><ExternalLink size={10} /> ចុចដើម្បីបើកមើល</div>
          </div>
        </a>
      ) : (
        <div className="text-[0.6875rem] mb-4" style={{ color: C.inkSoft }}>មិនទាន់មានវិក័យបត្រភ្ជាប់ទេ</div>
      )}

      {expense.note && (
        <div className="text-xs rounded-xl p-3 mb-4" style={{ background: C.bgAlt, color: C.ink }}>{expense.note}</div>
      )}

      {expense.paid && expense.paidDate && (expense.vendorId || expense.vendor) && onPrintReceipt && (
        <button onClick={onPrintReceipt} className="w-full flex items-center justify-center gap-1.5 rounded-xl py-2.5 mb-2 text-xs font-semibold" style={{ background: tint(C.greenMid, 12), color: C.greenMid }}>
          <Printer size={13} /> ព្រីនបង្កាន់ដៃទូទាត់ (ថ្ងៃ {fmtDate(expense.paidDate)})
        </button>
      )}

      {stamped && (
        <button onClick={onShowStamped} className="w-full min-h-11 flex items-center justify-center gap-1.5 rounded-xl mb-2 text-xs font-semibold" style={{ background: tint(C.paid, 12), color: C.paid }}>
          <Stamp size={14} /> មើលរូបបោះត្រា «ទូទាត់រួច»
        </button>
      )}
      {expense.paid && (!stamped || stampMore) && canStamp(expense) && onStamp && (
        <button onClick={onStamp} className="w-full min-h-11 flex items-center justify-center gap-1.5 rounded-xl mb-2 text-xs font-semibold" style={{ background: tint(C.paid, 12), color: C.paid }}>
          <Stamp size={14} /> {stampMore ? "បោះត្រាម្តងទៀត (មានសន្លឹកថ្មី)" : "បោះត្រា «ទូទាត់រួច» និងផ្ញើ"}
        </button>
      )}

      {can(role, "editExpense") && (
        <div className="flex gap-2">
          <button onClick={onEdit} className="flex-1 flex items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-semibold" style={{ background: C.bgAlt, color: C.green }}>
            <Pencil size={13} /> កែសម្រួល
          </button>
          {can(role, "deleteExpense") && (
            <button onClick={onDelete} className="flex-1 flex items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-semibold" style={{ background: tint(C.red, 10), color: C.red }}>
              <Trash2 size={13} /> លុប
            </button>
          )}
        </div>
      )}
    </SheetModal>
  );
}
