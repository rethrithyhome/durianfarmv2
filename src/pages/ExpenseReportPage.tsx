import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Download } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useFarmSettings } from "@/hooks/useFarmSettings";
import { useExpenses } from "@/hooks/useExpenses";
import { useCategoryOptions, useVendors } from "@/hooks/useVendors";
import { fmtCurrency, fmtTotals, sumTotals, addTotals, emptyTotals, type Totals } from "@/lib/currency";
import { fmtDate, monthRange } from "@/lib/format";
import { downloadCSV } from "@/lib/csv";
import { C } from "@/lib/tokens";
import { PrintHeader, PrintFooter } from "@/components/ui/PrintLayout";
import { inputCls, inputStyle } from "@/components/ui/primitives";
import { PdfButton } from "@/components/ui/PdfButton";
import { PrintButton } from "@/components/ui/PrintButton";

export function ExpenseReportPage() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const enabled = !!profile?.farmId;
  const farmQ = useFarmSettings(enabled);
  const expensesQ = useExpenses(enabled);
  const vendorsQ = useVendors(enabled);
  const cats = useCategoryOptions(enabled);

  const farm = farmQ.data;
  // Default: the current calendar month, 1st to last day.
  const [start, setStart] = useState(() => monthRange(0).start);
  const [end, setEnd] = useState(() => monthRange(0).end);
  const yr = new Date().getFullYear();
  const presets = [
    { label: "ខែនេះ", ...monthRange(0) },
    { label: "ខែមុន", ...monthRange(-1) },
    { label: `ឆ្នាំ ${yr}`, start: `${yr}-01-01`, end: `${yr}-12-31` },
  ];
  const [vendorId, setVendorId] = useState(""); // "" = all vendors
  const [onlyUnpaid, setOnlyUnpaid] = useState(false);

  const expenses = useMemo(() => expensesQ.data ?? [], [expensesQ.data]);
  const vendors = useMemo(() => vendorsQ.data ?? [], [vendorsQ.data]);
  const vendorName = (id?: string | null, fallback?: string | null) => (id && vendors.find((v) => v.id === id)?.name) || fallback || "";
  const selectedVendor = vendors.find((v) => v.id === vendorId);

  // One combined table, sorted by category then date — as requested,
  // rather than a separate table per category.
  const rows = useMemo(() => {
    const inRange = expenses.filter((e) => e.date >= start && e.date <= end
      && (!vendorId || e.vendorId === vendorId) && (!onlyUnpaid || !e.paid));
    inRange.sort((a, b) => cats.label(a.category).localeCompare(cats.label(b.category)) || a.date.localeCompare(b.date));
    return inRange;
  }, [expenses, start, end, vendorId, onlyUnpaid, cats]);

  const total = sumTotals(rows);
  const totalUnpaid = sumTotals(rows.filter((e) => !e.paid));

  const byCategory = useMemo(() => {
    const map = new Map<string, { t: Totals; khr: number }>();
    for (const e of rows) {
      const cur = map.get(e.category) ?? { t: emptyTotals(), khr: 0 };
      addTotals(cur.t, e.amount, e.currency); cur.khr += e.amountKhr;
      map.set(e.category, cur);
    }
    return [...map.entries()].map(([key, v]) => ({ key, label: cats.label(key), total: v.t, khr: v.khr })).sort((a, b) => b.khr - a.khr);
  }, [rows, cats]);

  const byVendor = useMemo(() => {
    const map = new Map<string, { name: string; total: Totals; unpaid: Totals; unpaidKhr: number; khr: number }>();
    for (const e of rows) {
      const name = vendorName(e.vendorId, e.vendor) || "គ្មានអ្នកលក់/ដេប៉ូ";
      const cur = map.get(name) ?? { name, total: emptyTotals(), unpaid: emptyTotals(), unpaidKhr: 0, khr: 0 };
      addTotals(cur.total, e.amount, e.currency); cur.khr += e.amountKhr;
      if (!e.paid) { addTotals(cur.unpaid, e.amount, e.currency); cur.unpaidKhr += e.amountKhr; }
      map.set(name, cur);
    }
    return [...map.values()].sort((a, b) => b.unpaidKhr - a.unpaidKhr || b.khr - a.khr);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, vendors]);

  const exportCSV = () => {
    downloadCSV(`expenses-${start}_${end}.csv`, [
      ["ថ្ងៃ", "ប្រភេទ", "ចំនួនទឹកប្រាក់", "រូបិយប័ណ្ណ", "ស្មើជារៀល (ឯកសារយោង)", "ស្ថានភាព", "ថ្ងៃទូទាត់", "អ្នកលក់/ដេប៉ូ", "លេខវិក័យបត្រ", "កំណត់ចំណាំ"],
      ...rows.map((e) => [
        e.date, cats.label(e.category), e.amount, e.currency, Math.round(e.amountKhr),
        e.paid ? "បង់រួច" : "ជំពាក់", e.paidDate ?? "", vendorName(e.vendorId, e.vendor), e.invoiceNo ?? "", e.note ?? "",
      ]),
      ["", "", "", "", "", "", "", "", "", ""],
      ["", "សរុប (រៀល)", Math.round(total.KHR), "KHR", "", "", "", "", "", ""],
      ["", "សរុប (ដុល្លារ)", total.USD.toFixed(2), "USD", "", "", "", "", "", ""],
      ["", "នៅជំពាក់ (រៀល)", Math.round(totalUnpaid.KHR), "KHR", "", "", "", "", "", ""],
      ["", "នៅជំពាក់ (ដុល្លារ)", totalUnpaid.USD.toFixed(2), "USD", "", "", "", "", "", ""],
    ]);
  };

  const th = { border: `1px solid ${C.line}`, background: C.bgAlt } as const;
  const td = { border: `1px solid ${C.line}` } as const;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" style={{ background: C.bg }}>
      <div className="no-print sticky short:static top-0 z-20 px-4 lg:px-8 py-3" style={{ background: C.card, borderBottom: `1px solid ${C.line}` }}>
        <div className="flex items-center justify-between mb-3">
          <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-xs font-medium" style={{ color: C.greenMid }}><ArrowLeft size={15} /> ត្រឡប់ក្រោយ</button>
          <div className="flex items-center gap-2">
            <button onClick={exportCSV} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.6875rem] font-semibold" style={{ background: C.bgAlt, color: C.green }}><Download size={13} /> CSV</button>
            <PdfButton filename={`expenses-${start}_${end}`} dated={false} />
            <PrintButton filename="expenses-report" className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold" />
          </div>
        </div>
        <div className="flex gap-1.5 mb-2">
          {presets.map((p) => {
            const on = p.start === start && p.end === end;
            return (
              <button key={p.label} onClick={() => { setStart(p.start); setEnd(p.end); }} className="rounded-full px-3 py-1.5 text-[0.6875rem] font-semibold" style={{ background: on ? C.green : C.bgAlt, color: on ? C.onAccent : C.ink }}>{p.label}</button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="min-w-0">
            <div className="text-[0.65625rem] mb-1" style={{ color: C.inkSoft }}>ពីថ្ងៃ</div>
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={inputCls} style={inputStyle} />
          </div>
          <div className="min-w-0">
            <div className="text-[0.65625rem] mb-1" style={{ color: C.inkSoft }}>ដល់ថ្ងៃ</div>
            <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={inputCls} style={inputStyle} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-2">
          <select value={vendorId} onChange={(e) => setVendorId(e.target.value)} className={inputCls} style={inputStyle}>
            <option value="">អ្នកលក់/ដេប៉ូ ទាំងអស់</option>
            {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
          <button onClick={() => setOnlyUnpaid((x) => !x)} className="rounded-xl px-3 text-xs font-semibold" style={{ background: onlyUnpaid ? C.owed : C.bgAlt, color: onlyUnpaid ? C.onAccent : C.ink, border: `1px solid ${C.line}` }}>
            {onlyUnpaid ? "✓ តែជំពាក់" : "តែជំពាក់"}
          </button>
        </div>
      </div>

      <div className="print-area p-5 lg:p-8 max-w-3xl mx-auto">
        <PrintHeader farmName={farm?.farmName} farmLogo={farm?.logo} title={selectedVendor ? `តារាងចំណាយ · ${selectedVendor.name}` : "តារាងចំណាយ"} subtitle={`${fmtDate(start)} – ${fmtDate(end)}${onlyUnpaid ? " · តែជំពាក់" : ""}`} />

        <div className="grid grid-cols-2 gap-2 mb-4">
          <div className="rounded-xl p-2.5 text-center" style={{ border: `1px solid ${C.line}` }}><div className="text-sm font-bold" style={{ color: C.ink }}>{fmtTotals(total)}</div><div className="text-[0.625rem]" style={{ color: C.inkSoft }}>ចំណាយសរុប</div></div>
          <div className="rounded-xl p-2.5 text-center" style={{ border: `1px solid ${C.line}` }}><div className="text-sm font-bold" style={{ color: C.owed }}>{fmtTotals(totalUnpaid)}</div><div className="text-[0.625rem]" style={{ color: C.inkSoft }}>នៅជំពាក់</div></div>
        </div>

        {rows.length === 0 ? (
          <div className="text-xs" style={{ color: C.inkSoft }}>គ្មានទិន្នន័យក្នុងចន្លោះថ្ងៃនេះទេ</div>
        ) : (
          <>
            <div className="table-scroll mb-5"><table className="w-full text-[0.6875rem]" style={{ borderCollapse: "collapse" }}>
              <thead><tr>{["ថ្ងៃ", "ប្រភេទ", "ចំនួនទឹកប្រាក់", "ស្ថានភាព", "អ្នកលក់/ដេប៉ូ", "វិក័យបត្រ"].map((h) => <th key={h} className="text-left p-1.5" style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.id}>
                    <td className="p-1.5 whitespace-nowrap" style={td}>{fmtDate(e.date)}</td>
                    <td className="p-1.5" style={td}>{cats.label(e.category)}</td>
                    <td className="p-1.5" style={td}>{fmtCurrency(e.amount, e.currency)}</td>
                    <td className="p-1.5" style={{ ...td, fontWeight: 700, color: e.paid ? C.paid : C.owed }}>{e.paid ? "បង់រួច" : "ជំពាក់"}</td>
                    <td className="p-1.5 min-w-28" style={td}>{vendorName(e.vendorId, e.vendor)}</td>
                    <td className="p-1.5" style={td}>{e.invoiceNo ?? ""}</td>
                  </tr>
                ))}
                <tr>
                  <td className="p-1.5 font-semibold" style={{ ...td, background: C.bgAlt }} colSpan={2}>សរុប</td>
                  <td className="p-1.5 font-semibold" style={{ ...td, background: C.bgAlt }} colSpan={4}>{fmtTotals(total)}</td>
                </tr>
              </tbody>
            </table></div>

            <h2 className="text-sm font-bold mb-2" style={{ color: C.green }}>សង្ខេបតាមប្រភេទ</h2>
            <div className="table-scroll"><table className="w-full text-[0.6875rem]" style={{ borderCollapse: "collapse" }}>
              <thead><tr>{["ប្រភេទ", "សរុប"].map((h) => <th key={h} className="text-left p-1.5" style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {byCategory.map((c) => (
                  <tr key={c.key}>
                    <td className="p-1.5" style={td}>{c.label}</td>
                    <td className="p-1.5" style={td}>{fmtTotals(c.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>

            {!selectedVendor && byVendor.length > 0 && (
              <>
                <h2 className="text-sm font-bold mb-2 mt-5" style={{ color: C.green }}>សង្ខេបតាមអ្នកលក់/ដេប៉ូ</h2>
                <div className="table-scroll"><table className="w-full text-[0.6875rem]" style={{ borderCollapse: "collapse" }}>
                  <thead><tr>{["អ្នកលក់/ដេប៉ូ", "សរុប", "នៅជំពាក់"].map((h) => <th key={h} className="text-left p-1.5" style={th}>{h}</th>)}</tr></thead>
                  <tbody>
                    {byVendor.map((v) => (
                      <tr key={v.name}>
                        <td className="p-1.5" style={td}>{v.name}</td>
                        <td className="p-1.5" style={td}>{fmtTotals(v.total)}</td>
                        <td className="p-1.5" style={{ ...td, color: v.unpaidKhr ? C.owed : undefined }}>{fmtTotals(v.unpaid)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>
              </>
            )}
          </>
        )}

        <PrintFooter />
      </div>
    </div>
  );
}
