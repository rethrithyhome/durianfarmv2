import { useState } from "react";
import { AlertTriangle, CalendarRange, CheckCircle2, Clock, ReceiptText, Settings2 } from "lucide-react";
import type { Currency, Expense, Tree, Vendor } from "@/types/domain";
import { SheetModal } from "@/components/ui/SheetModal";
import { Badge, Field, PrimaryButton, inputCls, inputStyle } from "@/components/ui/primitives";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import type { CategoryOption } from "@/hooks/useVendors";
import { fmtCurrency, toKhr } from "@/lib/currency";
import type { budgetImpact } from "@/lib/budget";
import { C, tint } from "@/lib/tokens";
import { DocumentPicker } from "@/components/ui/DocumentPicker";
import { fmtPeriod, localISO, todayISO } from "@/lib/format";
import { DUP_LABEL, findDuplicates, inPeriod, type DupMatch } from "@/lib/duplicates";
import { errorMessage } from "@/lib/errors";
import { ExpenseLine } from "./ExpenseLine";
import { VendorForm } from "./VendorForm";

interface Props {
  initial?: Expense;
  /** Everything recorded so far, to catch the same spending entered twice. */
  expenses: Expense[];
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
const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return localISO(d); };
const round2 = (n: number) => Math.round(n * 100) / 100;

export function ExpenseForm({ initial, expenses, trees, vendors, categories, exchangeRate, onManageCategories, onClose, onSubmit, budgetCheck }: Props) {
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
  // One entry for several days (a weekly total) instead of one receipt.
  const [isPeriod, setIsPeriod] = useState(!!initial?.periodStart);
  const [from, setFrom] = useState(initial?.periodStart ?? daysAgo(6));
  const [to, setTo] = useState(initial?.periodEnd ?? initial?.date ?? todayISO());
  // Entries in that range the person says are NOT part of the total.
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [matches, setMatches] = useState<DupMatch[] | null>(null);
  const [addingVendor, setAddingVendor] = useState(false);
  // A vendor created from this form may not be in `vendors` until the
  // parent re-renders, so remember it locally for the dropdown.
  const [justAdded, setJustAdded] = useState<Vendor | null>(null);

  const vendorList = justAdded && !vendors.some((v) => v.id === justAdded.id) ? [...vendors, justAdded] : vendors;
  const vendor = vendorList.find((v) => v.id === vendorId);
  // Keep a category that was deleted/renamed away still selectable on old records.
  const categoryList = categories.some((c) => c.key === category) ? categories : [...categories, { key: category, label: "ផ្សេងៗ (ចាស់)" }];

  const entryDate = isPeriod ? to : date;
  const others = expenses.filter((e) => e.id !== initial?.id);
  const recent = vendorId && !isPeriod ? others.filter((e) => e.vendorId === vendorId).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5) : [];
  // Already recorded in the range: taken off the total, so only the rest is added.
  const covered = isPeriod && !initial && vendorId && from && to ? inPeriod(others, vendorId, from, to) : [];
  const counted = covered.filter((e) => e.currency === currency && !excluded.has(e.id));
  const already = round2(counted.reduce((s, e) => s + e.amount, 0));
  const net = round2((Number(amount) || 0) - already);

  const impact = budgetCheck ? budgetCheck(category, entryDate, toKhr(Math.max(net, 0), currency, exchangeRate)) : null;

  const submit = async (confirmed?: DupMatch[]) => {
    const numeric = Number(amount);
    if (!amount || !(numeric > 0)) { setError("សូមបញ្ចូលចំនួនទឹកប្រាក់"); return; }
    if (paid === null) { setError("សូមជ្រើសរើសស្ថានភាពទូទាត់៖ «បង់រួច» ឬ «ជំពាក់»"); return; }
    if (!paid && !vendorId) { setError("សូមជ្រើសរើសអ្នកលក់/ដេប៉ូ សម្រាប់ចំណាយជំពាក់ — ដើម្បីតាមដានបំណុលតាមដេប៉ូនីមួយៗ"); return; }
    if (isPeriod) {
      if (!vendorId) { setError("សូមជ្រើសរើសអ្នកលក់/ដេប៉ូ ដើម្បីផ្ទៀងជាមួយចំណាយដែលកត់រួច"); return; }
      if (!from || !to || from > to) { setError("សូមពិនិត្យ «ពីថ្ងៃ» និង «ដល់ថ្ងៃ»"); return; }
      if (net <= 0) { setError("ចំនួនសរុបនេះត្រូវបានកត់រួចអស់ហើយ — មិនចាំបាច់កត់ទៀតទេ"); return; }
    } else if (!date) { setError("សូមជ្រើសរើសកាលបរិច្ឆេទ"); return; }
    else if (!initial && !invoiceNo.trim() && !note.trim() && !receiptUrl) {
      setError("សូមបំពេញលេខវិក្កយបត្រ ចំណាំ ឬភ្ជាប់រូប មួយយ៉ាងណា — ដើម្បីដឹងថាចំណាយនេះជាអ្វី"); return;
    }
    const vendorLabel = vendor?.name ?? (vendorId ? initial?.vendor ?? null : null);
    const period = { periodStart: isPeriod ? from : null, periodEnd: isPeriod ? to : null };
    // The person has just gone through `covered`, so those are not reported again.
    const seen = [...(initial?.dupOk ?? []), ...covered.map((e) => e.id)];
    if (!confirmed) {
      const same = initial && initial.amount === net && initial.currency === currency && initial.date === entryDate && (initial.vendorId ?? "") === vendorId
        && (initial.invoiceNo ?? "") === invoiceNo.trim() && (initial.periodStart ?? null) === period.periodStart && (initial.periodEnd ?? null) === period.periodEnd;
      const found = same ? [] : findDuplicates({ id: initial?.id, category, amount: net, currency, date: entryDate, vendorId: vendorId || null, vendor: vendorLabel, invoiceNo, note, dupOk: seen, ...period }, others);
      if (found.length) { setError(""); setMatches(found); return; }
    }
    const sumNote = already > 0 ? `សរុប ${fmtCurrency(numeric, currency)} − កត់រួច ${fmtCurrency(already, currency)}` : "";
    setMatches(null); setBusy(true); setError("");
    try {
      await onSubmit({
        ...(initial ?? {}),
        category, amount: net, currency,
        amountKhr: toKhr(net, currency, exchangeRate),
        exchangeRate,
        date: entryDate, paid, paidDate: paid ? (initial?.paidDate ?? entryDate) : null,
        ...period, dupOk: [...new Set([...seen, ...(confirmed ?? []).map((m) => m.expense.id)])],
        dueDate: paid ? null : dueDate || null,
        vendorId: vendorId || null,
        vendor: vendorLabel,
        invoiceNo: invoiceNo.trim() || null,
        receiptUrl, receiptName,
        treeId: treeId || null, note: [note.trim(), sumNote].filter(Boolean).join(" · "),
      });
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally { setBusy(false); }
  };

  return (
    <SheetModal title={initial ? "កែសម្រួលចំណាយ" : "កត់ត្រាចំណាយថ្មី"} onClose={onClose} guard wide>
      <div className="grid grid-cols-2 gap-1 rounded-xl p-1 mb-4" style={{ background: C.bgAlt }}>
        {([[false, ReceiptText, "មួយវិក្កយបត្រ"], [true, CalendarRange, "កត់សរុបច្រើនថ្ងៃ"]] as const).map(([v, Icon, label]) => (
          <button key={label} type="button" aria-pressed={isPeriod === v} onClick={() => { setIsPeriod(v); setError(""); }} className="min-h-11 rounded-lg flex items-center justify-center gap-1.5 text-xs font-semibold" style={{ background: isPeriod === v ? C.card : "transparent", color: isPeriod === v ? C.accent : C.inkSoft }}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>
      <div className="tablet:grid tablet:grid-cols-2 tablet:gap-x-6">
      <div className="min-w-0">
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
        label={isPeriod && !initial ? "លុយសរុបទាំងអស់ក្នុងចន្លោះថ្ងៃ *" : "ចំនួនទឹកប្រាក់ *"}
        amount={amount}
        currency={currency}
        exchangeRate={exchangeRate}
        onAmountChange={setAmount}
        onCurrencyChange={setCurrency}
        showConversion={false}
      />
      {isPeriod ? (
        <div className="grid grid-cols-2 gap-2">
          <Field label="ពីថ្ងៃ *"><input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className={inputCls} style={inputStyle} /></Field>
          <Field label="ដល់ថ្ងៃ *"><input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className={inputCls} style={inputStyle} /></Field>
        </div>
      ) : (
        <Field label="កាលបរិច្ឆេទ"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} style={inputStyle} /></Field>
      )}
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
      <Field label={paid === false || isPeriod ? "អ្នកលក់/ដេប៉ូ *" : "ទិញពី អ្នកលក់/ដេប៉ូ (ស្រេចចិត្ត)"}>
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
      </div>
      <div className="min-w-0">
      {recent.length > 0 && (
        <div className="rounded-xl p-3 mb-3 space-y-2" style={{ background: C.bgAlt }}>
          <div className="text-[0.6875rem] font-semibold" style={{ color: C.inkSoft }}>បានកត់ចុងក្រោយពីដេប៉ូនេះ</div>
          {recent.map((e) => <ExpenseLine key={e.id} e={e} />)}
        </div>
      )}
      {isPeriod && !initial && vendorId && (
        <div className="rounded-xl p-3 mb-3" style={{ background: C.bgAlt }}>
          <div className="text-[0.6875rem] font-semibold" style={{ color: C.inkSoft }}>{covered.length ? `កត់រួចក្នុងចន្លោះនេះ (${covered.length})` : "មិនទាន់មានចំណាយដេប៉ូនេះក្នុងចន្លោះថ្ងៃនេះទេ"}</div>
          {covered.length > 0 && <div className="text-[0.6875rem] mb-1" style={{ color: C.inkSoft }}>ដកសញ្ញាធីក បើចំណាយនោះមិនរាប់ក្នុងលុយសរុប</div>}
          {covered.map((e) => {
            const other = e.currency !== currency;
            return (
              <label key={e.id} className="block py-1.5" style={{ opacity: other ? 0.65 : 1 }}>
                <ExpenseLine e={e} lead={<input type="checkbox" className="w-5 h-5 shrink-0" style={{ accentColor: C.accent }} disabled={other} checked={!other && !excluded.has(e.id)} onChange={() => setExcluded((s) => { const n = new Set(s); if (!n.delete(e.id)) n.add(e.id); return n; })} />} />
              </label>
            );
          })}
          {covered.some((e) => e.currency !== currency) && <div className="text-[0.6875rem]" style={{ color: C.goldDeep }}>ចំណាយជារូបិយប័ណ្ណផ្សេង មិនត្រូវបានដកទេ</div>}
          {already > 0 && Number(amount) > 0 && (
            <div className="mt-2 pt-2 space-y-1 text-xs" style={{ borderTop: `1px solid ${C.line}`, color: C.ink }}>
              <div className="flex justify-between"><span>លុយសរុប</span><span>{fmtCurrency(Number(amount), currency)}</span></div>
              <div className="flex justify-between"><span>ដក កត់រួច</span><span>−{fmtCurrency(already, currency)}</span></div>
              <div className="flex justify-between text-sm font-bold" style={{ color: net > 0 ? C.accent : C.red }}><span>កត់បន្ថែម</span><span>{fmtCurrency(Math.max(net, 0), currency)}</span></div>
            </div>
          )}
        </div>
      )}
      {paid === false && (
        <Field label="ថ្ងៃត្រូវបង់ដេប៉ូ (ស្រេចចិត្ត — ដើម្បីរំលឹក)">
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputCls} style={inputStyle} />
        </Field>
      )}
      <Field label={isPeriod ? "លេខវិក័យបត្រ (ស្រេចចិត្ត)" : "លេខវិក័យបត្រ (បើគ្មាន សូមសរសេរចំណាំ ឬភ្ជាប់រូប)"}>
        <input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} placeholder="ឧ. INV-00123" className={inputCls} style={inputStyle} />
      </Field>
      <DocumentPicker
        url={receiptUrl}
        name={receiptName}
        onChange={(u, n) => { setReceiptUrl(u); setReceiptName(n); }}
        label="រូបវិក័យបត្រ/បង្កាន់ដៃ"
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
      </div>
      </div>
      <div className="tablet:sticky tablet:bottom-0 tablet:z-10 tablet:-mx-5 tablet:-mb-5 tablet:px-5 tablet:py-3 tablet:border-t" style={{ background: C.card, borderColor: C.line }}>
      {error && <div className="text-[0.6875rem] mb-3" style={{ color: C.red }}>{error}</div>}
      <PrimaryButton full onClick={() => submit()} disabled={busy}>{busy ? "កំពុងរក្សាទុក..." : initial ? "រក្សាទុកការផ្លាស់ប្តូរ" : paid === null ? "កត់ត្រាចំណាយ" : paid ? "កត់ត្រា — បង់រួច" : "កត់ត្រា — ជំពាក់"}</PrimaryButton>
      </div>

      {matches && (
        <SheetModal title="ប្រហែលកត់រួចហើយ" onClose={() => setMatches(null)}>
          <div className="flex gap-3 mb-3">
            <AlertTriangle size={22} color={C.goldDeep} className="shrink-0" />
            <p className="text-xs leading-relaxed" style={{ color: C.ink }}>អ្នកកំពុងកត់ <b>{vendor?.name ?? categoryList.find((c) => c.key === category)?.label} · {fmtCurrency(net, currency)}</b> ({isPeriod ? fmtPeriod(from, to) : fmtPeriod(date, date)}){invoiceNo.trim() ? ` #${invoiceNo.trim()}` : ""}។ សូមផ្ទៀងជាមួយចំណាយខាងក្រោម៖</p>
          </div>
          <div className="space-y-2 mb-4">
            {matches.slice(0, 6).map((m) => (
              <div key={m.expense.id} className="rounded-xl p-3" style={{ background: C.bgAlt }}>
                <div className="mb-1.5"><Badge label={DUP_LABEL[m.reason]} color={m.reason === "invoice" ? C.red : C.goldDeep} /></div>
                <ExpenseLine e={m.expense} title={categoryList.find((c) => c.key === m.expense.category)?.label} />
              </div>
            ))}
            {matches.length > 6 && <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>និង {matches.length - 6} ទៀត</div>}
          </div>
          <PrimaryButton full onClick={() => setMatches(null)}>ត្រឡប់ទៅពិនិត្យ — មិនទាន់រក្សាទុក</PrimaryButton>
          <button type="button" disabled={busy} onClick={() => submit(matches)} className="w-full min-h-11 mt-2 rounded-xl text-sm font-semibold" style={{ background: C.bgAlt, color: C.ink }}>រក្សាទុក ព្រោះខុសគ្នា</button>
        </SheetModal>
      )}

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
