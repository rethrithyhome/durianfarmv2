import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Archive, Images } from "lucide-react";
import { listFarmPhotos, buildPhotoZip } from "@/lib/photoBackup";
import { supabase } from "@/lib/supabaseClient";
import { buildXlsx, type Cell } from "@/lib/xlsx";
import { saveFile } from "@/lib/saveFile";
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
  { table: "paid_stamps", label: "វិក្កយបត្របោះត្រា" },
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

/** Weekly copies made by the weekly-backup Edge Function. */
const BUCKET = "backups";

async function listAutoBackups(farmId: string) {
  const { data, error } = await supabase.storage.from(BUCKET).list(farmId, { limit: 100, sortBy: { column: "name", order: "desc" } });
  if (error) throw error;
  return (data ?? []).filter((f) => f.name.endsWith(".json.gz")).map((f) => ({
    name: f.name,
    date: f.name.slice(0, 10),
    bytes: Number((f.metadata as { size?: number } | null)?.size ?? 0),
  }));
}

async function readAutoBackup(farmId: string, name: string): Promise<{ tables: Record<string, Record<string, unknown>[]> }> {
  const { data, error } = await supabase.storage.from(BUCKET).download(`${farmId}/${name}`);
  if (error || !data) throw error ?? new Error("download failed");
  const bytes = new Uint8Array(await data.arrayBuffer());
  // Some gateways already un-gzip the body; only decompress real gzip.
  const isGzip = bytes[0] === 0x1f && bytes[1] === 0x8b;
  const text = isGzip
    ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text()
    : new TextDecoder().decode(bytes);
  return JSON.parse(text);
}

const KH_DIGITS = "០១២៣៤៥៦៧៨៩";
const khDate = (iso: string) => {
  const [y, m, d] = iso.split("-");
  const months = ["មករា", "កុម្ភៈ", "មីនា", "មេសា", "ឧសភា", "មិថុនា", "កក្កដា", "សីហា", "កញ្ញា", "តុលា", "វិច្ឆិកា", "ធ្នូ"];
  return `${Number(d)} ${months[Number(m) - 1]} ${y}`.replace(/\d/g, (c) => KH_DIGITS[Number(c)]);
};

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
export function BackupSection({ farmId }: { farmId?: string }) {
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
      await saveFile(await buildXlsx(sheets), `jeslekafarm-backup-${todayISO()}.xlsx`);
      setStatus("✓ បានទាញយករួចរាល់");
    } catch (err) {
      setError(errorMessage(err)); setStatus("");
    } finally { setBusy(false); }
  };

  // Photos: one ZIP, a month at a time or everything.
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const [photoMonth, setPhotoMonth] = useState(months[0]);
  const [photoStatus, setPhotoStatus] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const runPhotos = async () => {
    setPhotoBusy(true); setError(""); setPhotoStatus("កំពុងរករូប...");
    try {
      const files = await listFarmPhotos(photoMonth);
      if (files.length === 0) { setPhotoStatus("គ្មានរូបក្នុងរយៈពេលនេះទេ"); return; }
      const zip = await buildPhotoZip(files, (d, t) => setPhotoStatus(`កំពុងទាញរូប ${d}/${t}...`));
      await saveFile(zip, `jeslekafarm-photos-${photoMonth || "all"}.zip`);
      setPhotoStatus(`✓ បានទាញយក ${files.length} រូប (${(zip.size / 1048576).toFixed(1)} MB)`);
    } catch (err) {
      setError(errorMessage(err)); setPhotoStatus("");
    } finally { setPhotoBusy(false); }
  };

  const auto = useQuery({ queryKey: ["auto-backups", farmId], queryFn: () => listAutoBackups(farmId!), enabled: !!farmId });
  const [opening, setOpening] = useState("");

  const downloadAuto = async (name: string, date: string) => {
    if (!farmId) return;
    setOpening(name); setError("");
    try {
      const file = await readAutoBackup(farmId, name);
      const sheets = TABLES.map((t) => ({ name: t.label, rows: toRows(file.tables?.[t.table] ?? []) }));
      await saveFile(await buildXlsx(sheets), `jeslekafarm-backup-${date}.xlsx`);
    } catch (err) {
      setError(errorMessage(err));
    } finally { setOpening(""); }
  };

  return (
    <div className="space-y-3">
    <div className="rounded-2xl p-4" style={{ background: C.card, border: `1px solid ${C.line}` }}>
      <div className="flex items-center gap-2 mb-2">
        <Archive size={16} color={C.green} />
        <span className="text-sm font-semibold" style={{ color: C.green }}>Backup ស្វ័យប្រវត្តិ</span>
      </div>
      <div className="text-[0.6875rem] mb-3" style={{ color: C.inkSoft }}>
        រៀងរាល់ថ្ងៃអាទិត្យ ម៉ោង ២ ព្រឹក ប្រព័ន្ធចម្លងទិន្នន័យទាំងអស់ទុកដោយស្វ័យប្រវត្តិ (រក្សាទុក ១២ សប្តាហ៍ចុងក្រោយ)។ ចុចលើកាលបរិច្ឆេទ ដើម្បីទាញយកជា Excel។
      </div>
      {auto.isLoading ? (
        <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>កំពុងផ្ទុក...</div>
      ) : auto.isError ? (
        <div className="text-[0.6875rem]" style={{ color: C.red }}>មិនអាចផ្ទុកបញ្ជី Backup បានទេ — សូមពិនិត្យអ៊ីនធឺណិត</div>
      ) : (auto.data ?? []).length === 0 ? (
        <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>មិនទាន់មាន Backup ស្វ័យប្រវត្តិនៅឡើយ — ច្បាប់ដំបូងនឹងធ្វើនៅថ្ងៃអាទិត្យនេះ។</div>
      ) : (
        <div className="space-y-1.5">
          {(auto.data ?? []).map((b, i) => (
            <button key={b.name} onClick={() => downloadAuto(b.name, b.date)} disabled={!!opening}
              className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-[0.71875rem] disabled:opacity-60"
              style={{ background: C.bgAlt, color: C.ink }}>
              <span className="font-semibold">{khDate(b.date)}{i === 0 && <span className="ml-1.5 font-normal" style={{ color: C.greenMid }}>· ចុងក្រោយ</span>}</span>
              <span className="flex items-center gap-1.5" style={{ color: C.inkSoft }}>
                {opening === b.name ? "កំពុងបង្កើត..." : <>{b.bytes > 0 && `${Math.max(1, Math.round(b.bytes / 1024))} KB`} <Download size={13} color={C.green} /></>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>

    <div className="rounded-2xl p-4" style={{ background: C.card, border: `1px solid ${C.line}` }}>
      <div className="text-sm font-semibold mb-2" style={{ color: C.green }}>ទាញយកឥឡូវនេះ</div>
      <div className="text-[0.71875rem] mb-3" style={{ color: C.inkSoft }}>
        ទាញយកទិន្នន័យទាំងអស់របស់ចម្ការ ជាឯកសារ Excel តែមួយ (សន្លឹកនីមួយៗសម្រាប់ចំណាយ កម្មករ ប្រាក់ឈ្នួល ដើម ការលក់ ...)។
        ណែនាំឲ្យទាញយកទុក យ៉ាងហោចណាស់ម្តងក្នុងមួយខែ ហើយរក្សាទុកនៅកន្លែងសុវត្ថិភាព (Google Drive, Telegram Saved Messages ...)។
      </div>
      <button onClick={run} disabled={busy} className="w-full rounded-xl py-3 text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60" style={{ background: "var(--grad-primary)", color: "#fff" }}>
        <Download size={16} /> {busy ? status || "កំពុងទាញ..." : "ទាញយកទិន្នន័យទាំងអស់ (Excel)"}
      </button>
      {!busy && status && <div className="text-[0.6875rem] mt-2" style={{ color: C.greenMid }}>{status}</div>}
      {error && <div className="rounded-xl px-3 py-2 text-[0.6875rem] mt-2" style={{ background: tint(C.red, 10), color: C.red }}>{error}</div>}
    </div>

    <div className="rounded-2xl p-4" style={{ background: C.card, border: `1px solid ${C.line}` }}>
      <div className="flex items-center gap-2 mb-2">
        <Images size={16} color={C.green} />
        <span className="text-sm font-semibold" style={{ color: C.green }}>Backup រូបភាព (ZIP)</span>
      </div>
      <div className="text-[0.71875rem] mb-3" style={{ color: C.inkSoft }}>
        Backup ខាងលើ មានតែទិន្នន័យ — រូបវិក្កយបត្រ រូបបោះត្រា និងរូបកម្មករ មានតែមួយច្បាប់ក្នុងប្រព័ន្ធ។
        ទាញយកជា ZIP ម្តងក្នុងមួយខែ ហើយទុកក្នុង Google Drive។ រូបកម្មករ និងដើមទុរេន ត្រូវបានដាក់បញ្ចូលរាល់លើក។
      </div>
      <div className="flex gap-2">
        <select value={photoMonth} onChange={(e) => setPhotoMonth(e.target.value)} disabled={photoBusy}
          className="rounded-xl px-3 text-sm outline-none" style={{ background: C.bgAlt, color: C.ink, border: `1px solid ${C.line}` }}>
          {months.map((m) => <option key={m} value={m}>{khDate(m + "-01").replace(/^\S+\s/, "")}</option>)}
          <option value="">ទាំងអស់</option>
        </select>
        <button onClick={runPhotos} disabled={photoBusy} className="flex-1 rounded-xl py-3 text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60" style={{ background: "var(--grad-primary)", color: "#fff" }}>
          <Download size={16} /> {photoBusy ? "កំពុងទាញ..." : "ទាញយករូប (ZIP)"}
        </button>
      </div>
      {photoStatus && <div className="text-[0.6875rem] mt-2" style={{ color: C.greenMid }}>{photoStatus}</div>}
    </div>
    </div>
  );
}
