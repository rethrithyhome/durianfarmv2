import { useState } from "react";
import type { Currency, Customer, Sale, SaleLocation } from "@/types/domain";
import { SheetModal } from "@/components/ui/SheetModal";
import { Field, PrimaryButton, inputCls, inputStyle } from "@/components/ui/primitives";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { SALE_TYPES } from "@/lib/constants";
import { fmtCurrency, toKhr } from "@/lib/currency";
import { localISO, todayISO } from "@/lib/format";
import { C } from "@/lib/tokens";

interface Props {
  initial?: Sale;
  locations: SaleLocation[];
  customers: Customer[];
  exchangeRate: number;
  onAddCustomer: (c: Partial<Customer>) => Promise<Customer>;
  onClose: () => void;
  onSubmit: (s: Partial<Sale>) => Promise<void>;
}

export function SaleForm({ initial, locations, customers, exchangeRate, onAddCustomer, onClose, onSubmit }: Props) {
  const [locationId, setLocationId] = useState(initial?.locationId ?? locations[0]?.id ?? "");
  const [customerId, setCustomerId] = useState(initial?.customerId ?? "");
  const [newCustomer, setNewCustomer] = useState("");
  const [saleType, setSaleType] = useState<Sale["saleType"]>(initial?.saleType ?? "retail");
  const [date, setDate] = useState(initial?.date ?? todayISO());
  const [quantity, setQuantity] = useState(initial?.quantity?.toString() ?? "");
  const [weightKg, setWeightKg] = useState(initial?.weightKg?.toString() ?? "");
  const [unitPrice, setUnitPrice] = useState(initial?.unitPrice?.toString() ?? "");
  const [currency, setCurrency] = useState<Currency>(initial?.currency ?? "KHR");
  const [note, setNote] = useState(initial?.note ?? "");
  const [paid, setPaid] = useState(initial?.paid ?? true);
  const [amountPaid, setAmountPaid] = useState(initial && !initial.paid && initial.amountPaid ? String(initial.amountPaid) : "");
  const [dueDate, setDueDate] = useState(() => initial?.dueDate ?? localISO(new Date(Date.now() + 7 * 86400000)));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const total = (Number(weightKg) || 0) * (Number(unitPrice) || 0);
  const totalKhr = toKhr(total, currency, exchangeRate);

  const submit = async () => {
    if (!locationId || !quantity) { setError("សូមជ្រើសទីតាំង និងបញ្ចូលចំនួនផ្លែ"); return; }
    if (!paid && !customerId) { setError("ការលក់ជំពាក់ ត្រូវជ្រើសរើសអតិថិជន — ដើម្បីដឹងថានរណាជំពាក់"); return; }
    const deposit = paid ? 0 : Number(amountPaid || 0);
    if (!paid && deposit >= total && total > 0) { setError("ប្រាក់បានទទួល ស្មើ ឬលើសចំណូលសរុប — សូមជ្រើស «បានទទួលលុយគ្រប់»"); return; }
    setError("");
    setBusy(true);
    try {
      await onSubmit({
        ...(initial ?? {}), locationId, customerId: customerId || null, saleType, date,
        quantity: Number(quantity), weightKg: Number(weightKg || 0), unitPrice: Number(unitPrice || 0),
        totalRevenue: total, currency, totalRevenueKhr: totalKhr, exchangeRate,
        note: note.trim(),
        paid, amountPaid: deposit, dueDate: paid ? null : dueDate || null,
        paidDate: paid ? (initial?.paid !== false ? initial?.paidDate ?? date : todayISO()) : null,
      });
      onClose();
    } finally { setBusy(false); }
  };

  const addQuickCustomer = async () => {
    if (!newCustomer.trim()) return;
    const saved = await onAddCustomer({ name: newCustomer.trim(), type: saleType });
    setCustomerId(saved.id); setNewCustomer("");
  };

  return (
    <SheetModal title={initial ? "កែសម្រួលការលក់" : "កត់ត្រាការលក់ថ្មី"} onClose={onClose} guard>
      <Field label="ទីតាំង *">
        <select value={locationId} onChange={(e) => setLocationId(e.target.value)} className={inputCls} style={inputStyle}>
          {locations.length === 0 && <option value="">មិនទាន់មានទីតាំង</option>}
          {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </Field>
      <Field label="អតិថិជន (ស្រេចចិត្ត)">
        <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className={inputCls} style={inputStyle}>
          <option value="">មិនបញ្ជាក់</option>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <div className="flex gap-2 mt-2">
          <input value={newCustomer} onChange={(e) => setNewCustomer(e.target.value)} placeholder="បន្ថែមអតិថិជនថ្មី..." className="flex-1 rounded-lg px-2.5 py-1.5 text-[0.6875rem] outline-none" style={{ background: C.bgAlt, border: `1px solid ${C.line}`, color: C.ink }} />
          <button onClick={addQuickCustomer} className="rounded-lg px-2.5 text-[0.6875rem] font-semibold" style={{ background: C.bgAlt, color: C.greenMid }}>+</button>
        </div>
      </Field>
      <Field label="ប្រភេទលក់"><div className="grid grid-cols-2 gap-2">{SALE_TYPES.map((t) => <button key={t.key} onClick={() => setSaleType(t.key)} className="rounded-xl px-3 py-2 text-xs font-medium" style={{ background: saleType === t.key ? `color-mix(in srgb, ${C.greenMid} 12%, transparent)` : C.bgAlt, color: saleType === t.key ? C.greenMid : C.ink }}>{t.label}</button>)}</div></Field>
      <Field label="កាលបរិច្ឆេទ"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} style={inputStyle} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="ចំនួនផ្លែ *"><input type="number" min="0" value={quantity} onChange={(e) => setQuantity(e.target.value)} className={inputCls} style={inputStyle} /></Field>
        <Field label="ទម្ងន់ (kg)"><input type="number" min="0" step="0.1" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} className={inputCls} style={inputStyle} /></Field>
      </div>
      <CurrencyInput
        label="តម្លៃក្នុងមួយ kg"
        amount={unitPrice}
        currency={currency}
        exchangeRate={exchangeRate}
        onAmountChange={setUnitPrice}
        onCurrencyChange={setCurrency}
      />
      <div className="text-sm font-semibold mb-4" style={{ color: C.greenMid }}>
        ចំណូលសរុប៖ {fmtCurrency(total, currency)}
        {currency === "USD" && total > 0 && <span className="font-normal" style={{ color: C.inkSoft }}> (≈ {fmtCurrency(totalKhr, "KHR")})</span>}
      </div>
      <Field label="ការទូទាត់">
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => setPaid(true)} className="rounded-xl px-3 py-2 text-xs font-semibold" style={{ background: paid ? `color-mix(in srgb, ${C.paid} 14%, transparent)` : C.bgAlt, color: paid ? C.paid : C.ink }}>✓ បានទទួលលុយគ្រប់</button>
          <button onClick={() => setPaid(false)} className="rounded-xl px-3 py-2 text-xs font-semibold" style={{ background: !paid ? `color-mix(in srgb, ${C.owed} 12%, transparent)` : C.bgAlt, color: !paid ? C.owed : C.ink }}>អតិថិជនជំពាក់</button>
        </div>
      </Field>
      {!paid && (
        <div className="rounded-xl p-3 mb-3" style={{ background: `color-mix(in srgb, ${C.red} 6%, transparent)`, border: `1px solid color-mix(in srgb, ${C.red} 20%, transparent)` }}>
          <div className="grid grid-cols-2 gap-2">
            <Field label={`បានទទួលខ្លះ/កក់ (${currency === "USD" ? "$" : "៛"})`}><input type="number" min="0" inputMode="decimal" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} placeholder="0" className={inputCls} style={inputStyle} /></Field>
            <Field label="ថ្ងៃសន្យាបង់"><input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputCls} style={inputStyle} /></Field>
          </div>
          <div className="text-xs font-semibold" style={{ color: C.red }}>
            នៅជំពាក់៖ {fmtCurrency(Math.max(0, total - Number(amountPaid || 0)), currency)}
          </div>
        </div>
      )}
      {error && <div className="text-[0.6875rem] mb-2" style={{ color: C.red }}>{error}</div>}
      <Field label="កំណត់ចំណាំ"><textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={inputCls} style={inputStyle} /></Field>
      <PrimaryButton full onClick={submit} disabled={busy}>{busy ? "កំពុងរក្សាទុក..." : initial ? "រក្សាទុកការផ្លាស់ប្តូរ" : "កត់ត្រាការលក់"}</PrimaryButton>
    </SheetModal>
  );
}
