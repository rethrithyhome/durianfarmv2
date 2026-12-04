import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useFarmSettings } from "@/hooks/useFarmSettings";
import { useExpenses } from "@/hooks/useExpenses";
import { useCategoryOptions, useVendors } from "@/hooks/useVendors";
import { fmtCurrency } from "@/lib/currency";
import { fmtDate } from "@/lib/format";
import { C } from "@/lib/tokens";
import { PrintHeader, PrintFooter } from "@/components/ui/PrintLayout";
import { inputCls, inputStyle } from "@/components/ui/primitives";
import type { Currency, Expense } from "@/types/domain";

/** Matches ExpensesPage's key for expenses with no vendor attached. */
const NO_VENDOR = "__none__";

const PAY_METHODS = ["សាច់ប្រាក់", "ABA", "ACLEDA", "Wing", "ផ្ទេរតាមធនាគារ", "ផ្សេងៗ"];

/** Short stable code from the settled expense ids, so reprinting the
 * same payment always shows the same receipt number. */
function receiptCode(date: string, ids: string[]): string {
  let h = 0;
  for (const ch of [...ids].sort().join("|")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `PAY-${date.replace(/-/g, "")}-${h.toString(36).toUpperCase().slice(-4).padStart(4, "0")}`;
}

/**
 * Printable document for one vendor/depot:
 *  - mode=paid      → payment receipt for the debts settled on `date`
 *                     (optionally only `ids`), to be signed by both sides
 *  - mode=statement → statement of everything still owed, to reconcile
 *                     with the depot before paying
 * URL: /vendor-receipt?vendor=<id|__none__>&mode=paid&date=YYYY-MM-DD[&ids=a,b]
 */
export function VendorReceiptPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const vendorParam = params.get("vendor") ?? NO_VENDOR;
  const mode = params.get("mode") === "statement" ? "statement" : "paid";
  const date = params.get("date") ?? "";
  const idsParam = params.get("ids");

  const { profile } = useAuth();
  const enabled = !!profile?.farmId;
  const farmQ = useFarmSettings(enabled);
  const expensesQ = useExpenses(enabled);
  const vendorsQ = useVendors(enabled);
  const cats = useCategoryOptions(enabled);

  const [method, setMethod] = useState(PAY_METHODS[0]);
  const [note, setNote] = useState("");

  const farm = farmQ.data;
  const vendor = (vendorsQ.data ?? []).find((v) => v.id === vendorParam);
  const matchesVendor = (e: Expense) => (e.vendorId || NO_VENDOR) === vendorParam;

  const rows = useMemo(() => {
    const all = expensesQ.data ?? [];
    const ids = idsParam ? new Set(idsParam.split(",")) : null;
    const list = all.filter((e) => matchesVendor(e) && (
      ids ? ids.has(e.id)
        : mode === "paid" ? e.paid && e.paidDate === date
        : !e.paid));
    return list.sort((a, b) => a.date.localeCompare(b.date));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expensesQ.data, vendorParam, mode, date, idsParam]);

  const stillOwed = useMemo(
    () => (expensesQ.data ?? []).filter((e) => matchesVendor(e) && !e.paid).reduce((s, e) => s + e.amountKhr, 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [expensesQ.data, vendorParam]
  );

  const totalKhr = rows.reduce((s, e) => s + e.amountKhr, 0);
  const byCurrency = rows.reduce<Partial<Record<Currency, number>>>((m, e) => { m[e.currency] = (m[e.currency] ?? 0) + e.amount; return m; }, {});
  const mixed = Object.keys(byCurrency).length > 1 || rows.some((e) => e.currency === "USD");
  const vendorName = vendor?.name ?? rows.find((e) => e.vendor)?.vendor ?? (vendorParam === NO_VENDOR ? "គ្មានអ្នកលក់/ដេប៉ូ" : "—");
  const isPaid = mode === "paid";
  const title = isPaid ? "បង្កាន់ដៃទូទាត់បំណុល" : "របាយការណ៍បំណុលនៅជំពាក់";
  const docNo = isPaid ? receiptCode(date, rows.map((e) => e.id)) : `STM-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`;

  const th = { border: `1px solid ${C.line}`, background: C.bgAlt } as const;
  const td = { border: `1px solid ${C.line}` } as const;
  const loading = expensesQ.isPending || vendorsQ.isPending;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" style={{ background: C.bg }}>
      <div className="no-print sticky top-0 px-4 lg:px-8 py-3" style={{ background: C.card, borderBottom: `1px solid ${C.line}` }}>
        <div className="flex items-center justify-between mb-3">
          <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-xs font-medium" style={{ color: C.greenMid }}><ArrowLeft size={15} /> ត្រឡប់ក្រោយ</button>
          <button onClick={() => window.print()} disabled={rows.length === 0} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold disabled:opacity-50" style={{ background: C.green, color: "#fff" }}><Printer size={13} /> បោះពុម្ព</button>
        </div>
        {isPaid && (
          <div className="grid grid-cols-2 gap-2">
            <select value={method} onChange={(e) => setMethod(e.target.value)} className={inputCls} style={inputStyle}>
              {PAY_METHODS.map((m) => <option key={m} value={m}>វិធីទូទាត់៖ {m}</option>)}
            </select>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="ចំណាំ (ឧ. លេខប្រតិបត្តិការ)" className={inputCls} style={inputStyle} />
          </div>
        )}
      </div>

      <div className="print-area p-5 lg:p-8 max-w-3xl mx-auto">
        <PrintHeader farmName={farm?.farmName} farmLogo={farm?.logo} title={title} subtitle={`លេខ៖ ${docNo}`} />

        <div className="grid grid-cols-2 gap-3 mb-4 text-[11.5px]">
          <div className="rounded-xl p-3" style={{ border: `1px solid ${C.line}` }}>
            <div className="text-[10.5px] mb-1" style={{ color: C.inkSoft }}>{isPaid ? "ទូទាត់ជូន" : "អ្នកលក់/ដេប៉ូ"}</div>
            <div className="font-bold text-sm" style={{ color: C.ink }}>{vendorName}</div>
            {vendor?.phone && <div style={{ color: C.ink }}>ទូរស័ព្ទ៖ {vendor.phone}</div>}
            {vendor?.address && <div style={{ color: C.ink }}>អាសយដ្ឋាន៖ {vendor.address}</div>}
          </div>
          <div className="rounded-xl p-3" style={{ border: `1px solid ${C.line}` }}>
            {isPaid ? (
              <>
                <div style={{ color: C.ink }}><span style={{ color: C.inkSoft }}>ថ្ងៃទូទាត់៖ </span><b>{fmtDate(date)}</b></div>
                <div style={{ color: C.ink }}><span style={{ color: C.inkSoft }}>វិធីទូទាត់៖ </span>{method}</div>
                {note && <div style={{ color: C.ink }}><span style={{ color: C.inkSoft }}>ចំណាំ៖ </span>{note}</div>}
              </>
            ) : (
              <>
                <div style={{ color: C.ink }}><span style={{ color: C.inkSoft }}>គិតត្រឹមថ្ងៃ៖ </span><b>{fmtDate(new Date().toISOString().slice(0, 10))}</b></div>
                <div style={{ color: C.ink }}><span style={{ color: C.inkSoft }}>ចំនួនវិក័យបត្រ៖ </span>{rows.length}</div>
              </>
            )}
          </div>
        </div>

        {loading ? (
          <div className="text-xs" style={{ color: C.inkSoft }}>កំពុងផ្ទុក...</div>
        ) : rows.length === 0 ? (
          <div className="text-xs" style={{ color: C.inkSoft }}>{isPaid ? "រកមិនឃើញការទូទាត់សម្រាប់ដេប៉ូ និងថ្ងៃនេះទេ" : "គ្មានបំណុលនៅជំពាក់ទេ"}</div>
        ) : (
          <>
            <table className="w-full text-[11px] mb-3" style={{ borderCollapse: "collapse" }}>
              <thead>
                <tr>{["ល.រ", "ថ្ងៃទិញ", "លេខវិក័យបត្រ", "ប្រភេទ / ចំណាំ", "ចំនួនទឹកប្រាក់", ...(mixed ? ["ស្មើ (៛)"] : [])].map((h) => <th key={h} className="text-left p-1.5" style={th}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((e, i) => (
                  <tr key={e.id}>
                    <td className="p-1.5" style={td}>{i + 1}</td>
                    <td className="p-1.5 whitespace-nowrap" style={td}>{fmtDate(e.date)}</td>
                    <td className="p-1.5" style={td}>{e.invoiceNo ?? "—"}</td>
                    <td className="p-1.5" style={td}>{cats.label(e.category)}{e.note ? ` — ${e.note}` : ""}</td>
                    <td className="p-1.5 text-right whitespace-nowrap" style={td}>{fmtCurrency(e.amount, e.currency)}</td>
                    {mixed && <td className="p-1.5 text-right whitespace-nowrap" style={td}>{fmtCurrency(e.amountKhr, "KHR")}</td>}
                  </tr>
                ))}
                {mixed && (Object.entries(byCurrency) as [Currency, number][]).map(([cur, amt]) => (
                  <tr key={cur}>
                    <td className="p-1.5" style={{ ...td, background: C.bgAlt }} colSpan={4}>សរុបជា {cur === "USD" ? "ដុល្លារ" : "រៀល"}</td>
                    <td className="p-1.5 text-right" style={{ ...td, background: C.bgAlt }}>{fmtCurrency(amt, cur)}</td>
                    <td className="p-1.5" style={{ ...td, background: C.bgAlt }} />
                  </tr>
                ))}
                <tr>
                  <td className="p-1.5 font-bold" style={{ ...td, background: C.bgAlt }} colSpan={mixed ? 5 : 4}>{isPaid ? "សរុបបានទូទាត់" : "សរុបនៅជំពាក់"}</td>
                  <td className="p-1.5 font-bold text-right whitespace-nowrap" style={{ ...td, background: C.bgAlt, color: isPaid ? C.green : C.goldDeep }}>{fmtCurrency(totalKhr, "KHR")}</td>
                </tr>
              </tbody>
            </table>

            {mixed && <div className="text-[10px] mb-3" style={{ color: C.inkSoft }}>* ចំនួនជាដុល្លារ ប្តូរជារៀលតាមអត្រានៅថ្ងៃទិញនីមួយៗ</div>}

            {isPaid && (
              <div className="rounded-xl p-3 text-[11.5px] mb-2 flex items-center justify-between" style={{ border: `1px solid ${C.line}` }}>
                <span style={{ color: C.inkSoft }}>នៅជំពាក់ {vendorName} បន្ត (គិតត្រឹមថ្ងៃនេះ)</span>
                <b style={{ color: stillOwed > 0 ? C.goldDeep : C.green }}>{stillOwed > 0 ? fmtCurrency(stillOwed, "KHR") : "សងរួចទាំងអស់"}</b>
              </div>
            )}
          </>
        )}

        <PrintFooter left={isPaid ? "អ្នកទូទាត់ (ចម្ការ)" : "អ្នករៀបចំ (ចម្ការ)"} right={isPaid ? "អ្នកទទួលប្រាក់ (ដេប៉ូ)" : "បញ្ជាក់ដោយ (ដេប៉ូ)"} />
      </div>
    </div>
  );
}
