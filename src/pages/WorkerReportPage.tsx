import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Download } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useFarmSettings } from "@/hooks/useFarmSettings";
import { useWorkers } from "@/hooks/useWorkers";
import { GENDER_LABELS } from "@/lib/constants";
import { fmtCurrency } from "@/lib/currency";
import { fmtDate, todayISO } from "@/lib/format";
import { downloadCSV } from "@/lib/csv";
import { C } from "@/lib/tokens";
import { PrintHeader, PrintFooter } from "@/components/ui/PrintLayout";
import type { Worker } from "@/types/domain";
import { PdfButton } from "@/components/ui/PdfButton";
import { PrintButton } from "@/components/ui/PrintButton";

export function WorkerReportPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile } = useAuth();
  const enabled = !!profile?.farmId;
  const farmQ = useFarmSettings(enabled);
  // Prefer the worker list already filtered/sorted on the Workers page
  // (passed via navigation state) — there's only one place to filter and
  // sort workers now, not two competing copies. Falls back to all active
  // workers if this report is opened some other way (e.g. from Settings).
  const passedWorkers = (location.state as { workers?: Worker[] } | null)?.workers;
  const workersQ = useWorkers(enabled && !passedWorkers);

  const farm = farmQ.data;
  const rows = useMemo(() => {
    if (passedWorkers) return passedWorkers;
    return (workersQ.data ?? []).filter((w) => w.status === "active").sort((a, b) => a.name.localeCompare(b.name, "km"));
  }, [passedWorkers, workersQ.data]);

  const columns: { head: string; csvHead?: string; cell: (w: Worker) => string; wrap?: boolean }[] = [
    { head: "ឈ្មោះ", cell: (w) => w.name, wrap: true },
    { head: "ភេទ", cell: (w) => (w.gender ? GENDER_LABELS[w.gender] ?? "" : "") },
    { head: "លេខទូរស័ព្ទ", cell: (w) => w.phone ?? "" },
    { head: "កំណើត", csvHead: "ថ្ងៃខែឆ្នាំកំណើត", cell: (w) => (w.birthDate ? fmtDate(w.birthDate) : "") },
    { head: "តួនាទី", cell: (w) => w.position ?? "", wrap: true },
    { head: "ចម្រៀក", csvHead: "ចម្រៀក/តំបន់", cell: (w) => w.plot ?? "", wrap: true },
    { head: "ប្រភេទ", csvHead: "ប្រភេទប្រាក់ឈ្នួល", cell: (w) => (w.wageType === "monthly" ? "ប្រាក់ខែ" : "ប្រាក់ថ្ងៃ") },
    { head: "អត្រា", cell: (w) => (w.wageType === "monthly" || w.dailyRateMode === "hourly" ? fmtCurrency(w.wageRate, w.wageCurrency) : "ប្រែប្រួល") },
    { head: "ចូលធ្វើការ", csvHead: "ថ្ងៃចូលធ្វើការ", cell: (w) => (w.startDate ? fmtDate(w.startDate) : "") },
    { head: "ស្ថានភាព", cell: (w) => (w.status === "active" ? "កំពុងធ្វើការ" : "ឈប់ធ្វើការ") },
  ];
  // A column nobody has filled in only takes room from the others.
  const shown = columns.filter((c) => rows.some((w) => c.cell(w)));

  const exportCSV = () => {
    downloadCSV(`workers-${todayISO()}.csv`, [
      columns.map((c) => c.csvHead ?? c.head),
      ...rows.map((w) => columns.map((c) => c.cell(w))),
    ]);
  };

  const th = { border: `1px solid ${C.line}`, background: C.bgAlt } as const;
  const td = { border: `1px solid ${C.line}` } as const;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" style={{ background: C.bg }}>
      <div className="no-print sticky short:static top-0 z-20 px-4 lg:px-8 py-3" style={{ background: C.card, borderBottom: `1px solid ${C.line}` }}>
        <div className="flex items-center justify-between">
          <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-xs font-medium" style={{ color: C.greenMid }}><ArrowLeft size={15} /> ត្រឡប់ក្រោយ</button>
          <div className="flex items-center gap-2">
            <button onClick={exportCSV} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.6875rem] font-semibold" style={{ background: C.bgAlt, color: C.green }}><Download size={13} /> CSV</button>
            <PdfButton filename={"workers"} />
            <PrintButton filename="workers-report" className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold" />
          </div>
        </div>
        {!passedWorkers && (
          <div className="text-[0.65625rem] mt-2" style={{ color: C.inkSoft }}>កំពុងបង្ហាញ៖ កម្មករកំពុងធ្វើការទាំងអស់ តម្រៀបតាមឈ្មោះ — សម្រាប់ជ្រើសរើសបន្ថែម សូមចូលពីទំព័រ "កម្មករ"</div>
        )}
      </div>

      <div className="print-area p-5 lg:p-8 max-w-4xl mx-auto">
        <PrintHeader farmName={farm?.farmName} farmLogo={farm?.logo} title="បញ្ជីកម្មករ" count={`${rows.length} នាក់`} />

        {rows.length === 0 ? (
          <div className="text-xs" style={{ color: C.inkSoft }}>គ្មានទិន្នន័យទេ</div>
        ) : (
          <div className="table-scroll">
            <table className="w-full text-[0.65625rem]" style={{ borderCollapse: "collapse" }}>
              <thead><tr>{shown.map((c) => <th key={c.head} className="text-left p-1.5 whitespace-nowrap" style={th}>{c.head}</th>)}</tr></thead>
              <tbody>
                {rows.map((w) => (
                  <tr key={w.id}>
                    {shown.map((c) => <td key={c.head} className={`p-1.5 ${c.wrap ? "min-w-24" : "whitespace-nowrap"}`} style={td}>{c.cell(w)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <PrintFooter />
      </div>
    </div>
  );
}
