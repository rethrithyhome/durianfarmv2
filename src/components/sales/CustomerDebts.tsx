import { useState } from "react";
import { Phone, HandCoins, ChevronDown, ChevronUp, CheckCircle2 } from "lucide-react";
import { SheetModal } from "@/components/ui/SheetModal";
import { Badge, EmptyState, Field, PrimaryButton, inputCls, inputStyle } from "@/components/ui/primitives";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { applyPayment, customerDebts, dueColor, dueLabel, dueState, saleBalance, type DebtGroup } from "@/lib/debt";
import { fmtCurrency, fmtTotals } from "@/lib/currency";
import { fmtDate, todayISO } from "@/lib/format";
import { errorMessage } from "@/lib/errors";
import { C, tint } from "@/lib/tokens";
import type { Customer, Sale } from "@/types/domain";

export function CustomerDebts({
  sales, customers, canEdit, onSave,
}: {
  sales: Sale[];
  customers: Customer[];
  canEdit: boolean;
  onSave: (s: Sale) => Promise<unknown>;
}) {
  const confirm = useConfirm();
  const toast = useToast();
  const groups = customerDebts(sales, customers);
  const [open, setOpen] = useState<string | null>(null);
  const [receiving, setReceiving] = useState<Sale | null>(null);

  if (groups.length === 0) {
    return <EmptyState icon={CheckCircle2} title="គ្មានអតិថិជនជំពាក់ទេ" hint="ពេលលក់ជំពាក់ ជ្រើស «អតិថិជនជំពាក់» ក្នុងទម្រង់ការលក់ ដើម្បីតាមដាន និងរំលឹក" />;
  }

  const allTotals = groups.reduce((t, g) => ({ KHR: t.KHR + g.totals.KHR, USD: t.USD + g.totals.USD }), { KHR: 0, USD: 0 });
  const overdue = groups.filter((g) => g.state === "overdue").length;

  const settleAll = async (g: DebtGroup<Sale>) => {
    if (!(await confirm({ title: `ទទួលលុយគ្រប់ពី ${g.name}?`, message: `កត់ថា ${g.name} បានបង់ ${fmtTotals(g.totals)} គ្រប់ទាំង ${g.items.length} ដង ថ្ងៃនេះ។`, confirmLabel: "បានទទួលគ្រប់" }))) return;
    try {
      for (const s of g.items) await onSave(applyPayment(s, saleBalance(s), todayISO()));
      toast.success("បានកត់ត្រាការទទួលលុយ");
    } catch (err) { toast.error(errorMessage(err)); }
  };

  return (
    <>
      <div className="rounded-2xl p-3 mb-3 flex items-center justify-between" style={{ background: tint(C.red, 8), border: `1px solid ${tint(C.red, 20)}` }}>
        <div>
          <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>អតិថិជនជំពាក់យើងសរុប · {groups.length} នាក់</div>
          <div className="text-lg font-bold" style={{ color: C.owed }}>{fmtTotals(allTotals)}</div>
        </div>
        {overdue > 0 && <Badge label={`ហួសកំណត់ ${overdue} នាក់`} color={C.red} size="md" />}
      </div>

      <div className="grid gap-2.5 tablet:grid-cols-2 tablet:gap-3 items-start">
        {groups.map((g) => {
          const isOpen = open === g.key;
          return (
            <div key={g.key} className="min-w-0 rounded-2xl p-3" style={{ background: C.card, border: `1px solid ${g.state === "overdue" ? tint(C.red, 35) : C.line}` }}>
              <div className="flex items-start gap-2.5">
                <button onClick={() => setOpen(isOpen ? null : g.key)} className="flex-1 min-w-0 text-left">
                  <div className="text-sm font-semibold truncate" style={{ color: C.ink }}>{g.name}</div>
                  <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>
                    {g.items.length} ដង · តាំងពី {fmtDate(g.oldestDate)}
                    {g.earliestDue && <> · <span style={{ color: dueColor(g.state), fontWeight: 600 }}>{dueLabel(g.earliestDue)}</span></>}
                  </div>
                  <div className="text-base font-bold mt-0.5" style={{ color: C.owed }}>{fmtTotals(g.totals)}</div>
                </button>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  {g.phone && (
                    <a href={`tel:${g.phone.replace(/\s+/g, "")}`} className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold" style={{ background: tint(C.greenMid, 12), color: C.greenMid }}>
                      <Phone size={12} /> ហៅ
                    </a>
                  )}
                  <button onClick={() => setOpen(isOpen ? null : g.key)} className="p-1">{isOpen ? <ChevronUp size={16} color={C.inkSoft} /> : <ChevronDown size={16} color={C.inkSoft} />}</button>
                </div>
              </div>

              {isOpen && (
                <div className="mt-2 pt-2 space-y-2" style={{ borderTop: `1px solid ${C.line}` }}>
                  {g.items.map((s) => {
                    const st = dueState(s.dueDate);
                    return (
                      <div key={s.id} className="flex items-center gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="text-[0.71875rem] font-medium" style={{ color: C.ink }}>{fmtDate(s.date)} · {s.quantity} ផ្លែ · {fmtCurrency(s.totalRevenue, s.currency)}</div>
                          <div className="text-[0.65625rem]" style={{ color: C.inkSoft }}>
                            {s.amountPaid > 0 && <>បានទទួល {fmtCurrency(s.amountPaid, s.currency)} · </>}
                            នៅជំពាក់ <b style={{ color: C.owed }}>{fmtCurrency(saleBalance(s), s.currency)}</b>
                            {s.dueDate && <> · <span style={{ color: dueColor(st), fontWeight: 600 }}>{dueLabel(s.dueDate)}</span></>}
                          </div>
                        </div>
                        {canEdit && (
                          <button onClick={() => setReceiving(s)} className="shrink-0 flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[0.6875rem] font-semibold" style={{ background: "var(--grad-primary)", color: "#fff" }}>
                            <HandCoins size={12} /> ទទួលលុយ
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {canEdit && g.items.length > 1 && (
                    <button onClick={() => settleAll(g)} className="w-full rounded-xl py-2 text-[0.6875rem] font-semibold" style={{ background: C.bgAlt, color: C.green }}>
                      ទទួលលុយគ្រប់ទាំងអស់ពី {g.name}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {receiving && <ReceiveModal sale={receiving} onClose={() => setReceiving(null)} onSave={onSave} />}
    </>
  );
}

function ReceiveModal({ sale, onClose, onSave }: { sale: Sale; onClose: () => void; onSave: (s: Sale) => Promise<unknown> }) {
  const toast = useToast();
  const balance = saleBalance(sale);
  const [amount, setAmount] = useState(String(balance));
  const [date, setDate] = useState(todayISO());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const n = Number(amount);

  const submit = async () => {
    if (!(n > 0)) { setError("សូមបញ្ចូលចំនួនទឹកប្រាក់"); return; }
    if (n > balance + 0.001) { setError(`លើសចំនួនដែលនៅជំពាក់ (${fmtCurrency(balance, sale.currency)})`); return; }
    setBusy(true); setError("");
    try {
      await onSave(applyPayment(sale, n, date));
      toast.success(n >= balance ? "បានទទួលលុយគ្រប់ ✓" : "បានកត់ត្រាការទទួលលុយខ្លះ");
      onClose();
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  };

  return (
    <SheetModal title="ទទួលលុយពីអតិថិជន" onClose={onClose} guard>
      <div className="rounded-xl p-3 mb-4 text-[0.71875rem]" style={{ background: C.bgAlt, color: C.ink }}>
        ការលក់ថ្ងៃ {fmtDate(sale.date)} · សរុប {fmtCurrency(sale.totalRevenue, sale.currency)}
        {sale.amountPaid > 0 && <> · បានទទួល {fmtCurrency(sale.amountPaid, sale.currency)}</>}
        <div className="font-bold mt-0.5" style={{ color: C.owed }}>នៅជំពាក់ {fmtCurrency(balance, sale.currency)}</div>
      </div>
      <Field label={`ចំនួនទទួលបាន (${sale.currency === "USD" ? "$" : "៛"})`}>
        <input type="number" min="0" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputCls} style={inputStyle} />
      </Field>
      <div className="flex gap-2 -mt-2 mb-4">
        {[balance, balance / 2].filter((v, i) => i === 0 || v > 0).map((v, i) => (
          <button key={i} onClick={() => setAmount(String(Math.round(v * 100) / 100))} className="rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold" style={{ background: C.bgAlt, color: C.green }}>{i === 0 ? "គ្រប់ចំនួន" : "ពាក់កណ្តាល"}</button>
        ))}
      </div>
      <Field label="ថ្ងៃទទួល"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} style={inputStyle} /></Field>
      {n > 0 && n < balance && <div className="text-[0.6875rem] mb-3" style={{ color: C.owed }}>បន្ទាប់ពីនេះ នៅជំពាក់ {fmtCurrency(balance - n, sale.currency)}</div>}
      {error && <div className="text-[0.6875rem] mb-3" style={{ color: C.red }}>{error}</div>}
      <PrimaryButton full onClick={submit} disabled={busy}>{busy ? "កំពុងរក្សាទុក..." : "កត់ត្រាការទទួលលុយ"}</PrimaryButton>
    </SheetModal>
  );
}
