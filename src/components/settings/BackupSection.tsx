import { useState } from "react";
import { Download } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { buildXlsx, downloadBlob, type Cell } from "@/lib/xlsx";
import { todayISO } from "@/lib/format";
import { errorMessage } from "@/lib/errors";
import { C, tint } from "@/lib/tokens";

/** Every farm table, in the order the sheets appear. */
const TABLES: { table: string; label: string }[] = [
  { table: "expenses", label: "ចំណាយ" },
  { table: "vendors", label: "អ្នកលក់-ដេប៉ូ" },
  { table: "expense_categories", label: "ប្រភេទចំណាយ" },
  { table: "workers", label: "កម្មករ" },
  { table: "work_logs", label: "ម៉ោងការងារ" },
  { table: "payroll_payments", label: "ការបើកប្រាក់ឈ្នួល" },
  { table: "trees", label: "ដើមទុរេន" },
  { table: "care_logs", label: "ការថែទាំ" },
  { table: "yield_cycles", label: "វដ្តផ្លែ" },
  { table: "yield_events", label: "ទិន្នផល" },
  { table: "harvest_batches", label: "បាច់ប្រមូលផល" },
  { table: "sales", label: "ការលក់" },
  { table: "customers", label: "អតិថិជន" },
  { table: "sale_locations", label: "ទីតាំងលក់" },
  { table: "profiles", label: "អ្នកប្រើប្រាស់" },
  { table: "audit_logs", label: "ប្រវត្តិកែប្រែ" },
];

async function fetchAll(table: string): Promise<Record<string, unknown>[]> {
  const out: Record<string, unknown>[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await supabase.from(table).select("*").range(from, from + page - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < page) break;
  }
  return out;
}

function toRows(records: Record<string, unknown>[]): Cell[][] {
  if (records.length === 0) return [["(គ្មានទិន្នន័យ)"]];
  const cols = Array.from(new Set(records.flatMap((r) => Object.keys(r))));
  return [cols, ...records.map((r) => cols.map((c) => {
    const v = r[c];
    if (v === null || v === undefined) return null;
    if (typeof v === "object") return JSON.stringify(v);
    return v as Cell;
  }))];
}

/** Owner-only: download every table as one Excel file, to keep a copy of
 * the farm's records outside the app (and outside Supabase). */
export function BackupSection() {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const run = async () => {
    setBusy(true); setError("");
    try {
      const sheets = [];
      for (const t of TABLES) {
        setStatus(`កំពុងទាញ ${t.label}...`);
        sheets.push({ name: t.label, rows: toRows(await fetchAll(t.table)) });
      }
      setStatus("កំពុងបង្កើតឯកសារ...");
      downloadBlob(await buildXlsx(sheets), `jeslekafarm-backup-${todayISO()}.xlsx`);
      setStatus("✓ បានទាញយករួចរាល់");
    } catch (err) {
      setError(errorMessage(err)); setStatus("");
    } finally { setBusy(false); }
  };

  return (
    <div className="rounded-2xl p-4" style={{ background: C.card, border: `1px solid ${C.line}` }}>
      <div className="text-[11.5px] mb-3" style={{ color: C.inkSoft }}>
        ទាញយកទិន្នន័យទាំងអស់របស់ចម្ការ ជាឯកសារ Excel តែមួយ (សន្លឹកនីមួយៗសម្រាប់ចំណាយ កម្មករ ប្រាក់ឈ្នួល ដើម ការលក់ ...)។
        ណែនាំឲ្យទាញយកទុក យ៉ាងហោចណាស់ម្តងក្នុងមួយខែ ហើយរក្សាទុកនៅកន្លែងសុវត្ថិភាព (Google Drive, Telegram Saved Messages ...)។
      </div>
      <button onClick={run} disabled={busy} className="w-full rounded-xl py-3 text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60" style={{ background: "var(--grad-primary)", color: "#fff" }}>
        <Download size={16} /> {busy ? status || "កំពុងទាញ..." : "ទាញយកទិន្នន័យទាំងអស់ (Excel)"}
      </button>
      {!busy && status && <div className="text-[11px] mt-2" style={{ color: C.greenMid }}>{status}</div>}
      {error && <div className="rounded-xl px-3 py-2 text-[11px] mt-2" style={{ background: tint(C.red, 10), color: C.red }}>{error}</div>}
    </div>
  );
}
