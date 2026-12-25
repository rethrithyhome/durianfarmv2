import { useState } from "react";
import { CheckCircle2, Clock, Settings2 } from "lucide-react";
import type { Currency, Expense, Tree, Vendor } from "@/types/domain";
import { SheetModal } from "@/components/ui/SheetModal";
import { Field, PrimaryButton, inputCls, inputStyle } from "@/components/ui/primitives";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import type { CategoryOption } from "@/hooks/useVendors";
import { fmtCurrency, toKhr } from "@/lib/currency";
import type { budgetImpact } from "@/lib/budget";
import { C, tint } from "@/lib/tokens";
import { DocumentPicker } from "@/components/ui/DocumentPicker";
import { todayISO } from "@/lib/format";
import { errorMessage } from "@/lib/errors";
import { VendorForm } from "./VendorForm";

interface Props {
  initial?: Expense;
  trees: Tree[];
  vendors: Vendor[];
  categories: CategoryOption[];
  exchangeRate: number;
  onManageCategories?: () => void;
  onClose: () => void;
  onSubmit: (e: Partial<Expense>) => Promise<void>;
  /** Optional: how this expense would affect its category's monthly budget. */
  budgetCheck?: (category: string, date: string, amountKhr: number) => ReturnType<typeof budgetImpact>;
}

const NEW_VENDOR = "__new__";

export function ExpenseForm({ initial, trees, vendors, categories, exchangeRate, onManageCategories, onClose, onSubmit, budgetCheck }: Props) {
  const [category, setCategory] = useState<string>(initial?.category ?? (categories.find((c) => c.key === "fertilizer")?.key ?? categories[0]?.key ?? "other"));
  const [amount, setAmount] = useState(initial?.amount?.toString() ?? "");
  const [currency, setCurrency] = useState<Currency>(initial?.currency ?? "KHR");
  const [date, setDate] = useState(initial?.date ?? todayISO());
  // No default for a new expense: a preselected "paid" was too easy to
  // leave on by mistake for something bought on credit.
  const [paid, setPaid] = useState<boolean | null>(initial?.paid ?? null);
  const [vendorId, setVendorId] = useState(initial?.vendorId ?? "");
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? "");
  const [invoiceNo, setInvoiceNo] = useState(initial?.invoiceNo ?? "");
  const [receiptUrl, setReceiptUrl] = useState<string | null>(initial?.receiptUrl ?? null);
  const [receiptName, setReceiptName] = useState<string | null>(initial?.receiptName ?? null);
  const [treeId, setTreeId] = useState(initial?.treeId ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [addingVendor, setAddingVendor] = useState(false);
  // A vendor created from this form may not be in `vendors` until the
  // parent re-renders, so remember it locally for the dropdown.
  const [justAdded, setJustAdded] = useState<Vendor | null>(null);

  const vendorList = justAdded && !vendors.some((v) => v.id === justAdded.id) ? [...vendors, justAdded] : vendors;
  const vendor = vendorList.find((v) => v.id === vendorId);
  // Keep a category that was deleted/renamed away still selectable on old records.
  const categoryList = categories.some((c) => c.key === category) ? categories : [...categories, { key: category, label: "ផ្សេងៗ (ចាស់)" }];

  const impact = budgetCheck ? budgetCheck(category, date, toKhr(Number(amount) || 0, currency, exchangeRate)) : null;

  const submit = async () => {
    const numeric = Number(amount);
    if (!amount || !(numeric > 0)) { setError("សូមបញ្ចូលចំនួនទឹកប្រាក់"); return; }
    if (paid === null) { setError("សូមជ្រើសរើសស្ថានភាពទូទាត់៖ «បង់រួច» ឬ «ជំពាក់»"); return; }
    if (!paid && !vendorId) { setError("សូមជ្រើសរើសអ្នកលក់/ដេប៉ូ សម្រាប់ចំណាយជំពាក់ — ដើម្បីតាមដានបំណុលតាមដេប៉ូនីមួយៗ"); return; }
    setBusy(true); setError("");
    try {
      await onSubmit({
        ...(initial ?? {}),
        category, amount: numeric, currency,
        amountKhr: toKhr(numeric, currency, exchangeRate),
        exchangeRate,
        date, paid, paidDate: paid ? (initial?.paidDate ?? date) : null,
        dueDate: paid ? null : dueDate || null,
        vendorId: vendorId || null,
        vendor: vendor?.name ?? (vendorId ? initial?.vendor ?? null : null),
        invoiceNo: invoiceNo.trim() || null,
        receiptUrl, receiptName,
        treeId: treeId || null, note: note.trim(),
      });
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally { setBusy(false); }
  };

  return (
    <SheetModal title={initial ? "កែសម្រួលចំណាយ" : "កត់ត្រាចំណាយថ្មី"} onClose={onClose} guard>
      <Field label="ប្រភេទចំណាយ">
        <div className="flex gap-2">
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls} style={inputStyle}>
            {categoryList.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
          {onManageCategories && (
            <button aria-label="កែប្រភេទចំណាយ" type="button" onClick={(e) => { e.preventDefault(); onManageCategories(); }} title="គ្រប់គ្រងប្រភេទ" className="shrink-0 rounded-xl px-3 flex items-center" style={{ background: C.bgAlt, border: `1px solid ${C.line}` }}>
              <Settings2 size={16} color={C.greenMid} />
            </button>
          )}
        </div>
      </Field>
      <CurrencyInput
        label="ចំនួនទឹកប្រាក់ *"
        amount={amount}
        currency={currency}
        exchangeRate={exchangeRate}
        onAmountChange={setAmount}
        onCurrencyChange={setCurrency}
        showConversion={false}
      />
      <Field label="កាលបរិច្ឆេទ"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} style={inputStyle} /></Field>
      <Field label="ស្ថានភាពទូទាត់ *">
        <div className="grid grid-cols-2 gap-2">
          {([
            { value: false, icon: <Clock size={18} />, title: "ជំពាក់", hint: "បង់ដេប៉ូពេលក្រោយ", color: C.owed },
            { value: true, icon: <CheckCircle2 size={18} />, title: "បង់រួច", hint: "បានឲ្យលុយហើយ", color: C.paid },
          ]).map((o) => {
            const on = paid === o.value;
            return (
              <button key={o.title} type="button" aria-pressed={on} onClick={(e) => { e.preventDefault(); setPaid(o.value); setError(""); }}
                className="rounded-xl px-3 py-3 flex flex-col items-center gap-0.5"
                style={{ background: on ? tint(o.color, 16) : C.bgAlt, border: `2px solid ${on ? o.color : paid === null ? C.line : "transparent"}`, color: on ? o.color : C.inkSoft }}>
                {o.icon}
                <span className="text-sm font-bold">{o.title}</span>
                <span className="text-[0.65625rem]">{o.hint}</span>
              </button>
            );
          })}
        </div>
      </Field>
      <Field label={paid === false ? "ជំពាក់ អ្នកលក់/ដេប៉ូ *" : "ទិញពី អ្នកលក់/ដេប៉ូ (ស្រេចចិត្ត)"}>
        <select
          value={vendorId}
          onChange={(e) => { if (e.target.value === NEW_VENDOR) setAddingVendor(true); else setVendorId(e.target.value); }}
          className={inputCls}
          style={{ ...inputStyle, borderColor: paid === false && !vendorId ? C.owed : C.line }}
        >
          <option value="">— ជ្រើសរើស —</option>
          {vendorList.map((v) => <option key={v.id} value={v.id}>{v.name}{v.phone ? ` · ${v.phone}` : ""}</option>)}
          <option value={NEW_VENDOR}>＋ បន្ថែមអ្នកលក់/ដេប៉ូថ្មី...</option>
        </select>
        {initial?.vendor && !initial.vendorId && !vendorId && (
          <div className="text-[0.65625rem] mt-1" style={{ color: C.inkSoft }}>ឈ្មោះចាស់៖ {initial.vendor}</div>
        )}
      </Field>
      {paid === false && (
        <Field label="ថ្ងៃត្រូវបង់ដេប៉ូ (ស្រេចចិត្ត — ដើម្បីរំលឹក)">
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputCls} style={inputStyle} />
        </Field>
      )}
      <Field label="លេខវិក័យបត្រ (ស្រេចចិត្ត)">
        <input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} placeholder="ឧ. INV-00123" className={inputCls} style={inputStyle} />
      </Field>
      <DocumentPicker
        url={receiptUrl}
        name={receiptName}
        onChange={(u, n) => { setReceiptUrl(u); setReceiptName(n); }}
        label="រូបវិក័យបត្រ/បង្កាន់ដៃ (ស្រេចចិត្ត)"
        folder="expense-receipts"
      />
      <Field label="ភ្ជាប់ជាមួយដើម (ស្រេចចិត្ត)">
        <select value={treeId} onChange={(e) => setTreeId(e.target.value)} className={inputCls} style={inputStyle}>
          <option value="">មិនភ្ជាប់</option>
          {trees.map((t) => <option key={t.id} value={t.id}>{t.code}</option>)}
        </select>
      </Field>
      <Field label="កំណត់ចំណាំ"><textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={inputCls} style={inputStyle} /></Field>
      {impact && impact.state !== "ok" && Number(amount) > 0 && (
        <div className="rounded-xl p-2.5 mb-3 text-[0.6875rem]" style={{ background: tint(impact.state === "over" ? C.red : C.gold, impact.state === "over" ? 10 : 18), color: impact.state === "over" ? C.red : C.brown }}>
          {impact.state === "over"
            ? <>⚠️ ចំណាយនេះនឹងធ្វើឲ្យ <b>{categories.find((c) => c.key === category)?.label}</b> លើសថវិកាខែនេះ {fmtCurrency(impact.spentAfter - impact.budget, "KHR")} (ថវិកា {fmtCurrency(impact.budget, "KHR")})</>
            : <>ប្រយ័ត្ន៖ <b>{categories.find((c) => c.key === category)?.label}</b> នឹងប្រើ {Math.round((impact.spentAfter / impact.budget) * 100)}% នៃថវិកាខែនេះ — នៅសល់ {fmtCurrency(impact.budget - impact.spentAfter, "KHR")}</>}
        </div>
      )}
      {error && <div className="text-[0.6875rem] mb-3" style={{ color: C.red }}>{error}</div>}
      <PrimaryButton full onClick={submit} disabled={busy}>{busy ? "កំពុងរក្សាទុក..." : initial ? "រក្សាទុកការផ្លាស់ប្តូរ" : paid === null ? "កត់ត្រាចំណាយ" : paid ? "កត់ត្រា — បង់រួច" : "កត់ត្រា — ជំពាក់"}</PrimaryButton>

      {addingVendor && (
        <VendorForm
          existing={vendorList}
          onClose={() => setAddingVendor(false)}
          onSaved={(v) => { setJustAdded(v); setVendorId(v.id); }}
        />
      )}
    </SheetModal>
  );
}
