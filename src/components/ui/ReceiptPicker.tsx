import { useId, useState } from "react";
import { FileText, ImagePlus, Upload, X } from "lucide-react";
import { uploadPhoto } from "@/api";
import { isPdf, MAX_RECEIPTS } from "@/lib/receipts";
import { C, tint } from "@/lib/tokens";
import type { Receipt } from "@/types/domain";

const MAX_MB = 10;

/** Photos/PDFs of one invoice, one per page. Files are kept exactly as
 * provided so the small print stays legible. */
export function ReceiptPicker({ receipts, onChange, onBusy }: {
  receipts: Receipt[];
  onChange: (update: (prev: Receipt[]) => Receipt[]) => void;
  onBusy: (busy: boolean) => void;
}) {
  const inputId = useId();
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const room = MAX_RECEIPTS - receipts.length;

  const addFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!picked.length) return;
    const small = picked.filter((f) => f.size <= MAX_MB * 1024 * 1024);
    const files = small.slice(0, room);
    const problems: string[] = [];
    if (small.length < picked.length) problems.push(`មានឯកសារធំពេក — អតិបរមា ${MAX_MB}MB`);
    if (small.length > room) problems.push(`ដាក់បានច្រើនបំផុត ${MAX_RECEIPTS} សន្លឹក`);
    setError(problems.join(" · "));
    if (!files.length) return;
    onBusy(true);
    let failed = 0;
    // One after the other, so the pages keep the order they were picked in.
    for (const [i, file] of files.entries()) {
      setProgress(`កំពុងផ្ទុក ${i + 1}/${files.length}...`);
      try {
        const url = await uploadPhoto(file, "expense-receipts");
        onChange((prev) => [...prev, { url, name: file.name }]);
      } catch (err) { console.error(err); failed++; }
    }
    if (failed) setError([...problems, `ផ្ទុកមិនបាន ${failed} សន្លឹក សូមព្យាយាមម្តងទៀត`].join(" · "));
    setProgress(""); onBusy(false);
  };

  return (
    <div className="mb-4">
      <div className="text-[0.78125rem] font-medium mb-1.5" style={{ color: C.inkSoft }}>រូបវិក័យបត្រ/បង្កាន់ដៃ {receipts.length > 0 && `(${receipts.length} សន្លឹក)`}</div>
      {receipts.length === 0 ? (
        <label htmlFor={inputId} className="w-full h-20 rounded-xl flex flex-col items-center justify-center gap-1 cursor-pointer" style={{ background: C.bgAlt, border: `1.5px dashed ${C.line}` }}>
          <Upload size={18} color={C.goldDeep} />
          <span className="text-[0.6875rem] font-medium" style={{ color: C.inkSoft }}>{progress || `ផ្ទុករូប ឬ PDF — បានដល់ ${MAX_RECEIPTS} សន្លឹក`}</span>
        </label>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {receipts.map((r, i) => (
            <div key={r.url} className="relative aspect-[3/4] rounded-xl overflow-hidden" style={{ background: C.bgAlt, border: `1px solid ${C.line}` }}>
              <a href={r.url} target="_blank" rel="noreferrer" aria-label={`បើកមើលសន្លឹកទី ${i + 1}`} className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-1">
                {isPdf(r) ? <><FileText size={22} color={C.red} /><span className="text-[0.6875rem] max-w-full truncate" style={{ color: C.ink }}>{r.name ?? "PDF"}</span></>
                  : <img src={r.url} alt="" className="absolute inset-0 w-full h-full object-cover" />}
              </a>
              <span className="absolute bottom-1 left-1 rounded-full px-2 py-0.5 text-[0.6875rem] font-bold pointer-events-none" style={{ background: "rgba(0,0,0,0.6)", color: "#fff" }}>{i + 1}</span>
              <button type="button" aria-label={`ដកសន្លឹកទី ${i + 1}`} onClick={() => onChange((prev) => prev.filter((x) => x.url !== r.url))} className="absolute top-0 right-0 w-11 h-11 flex items-start justify-end p-1">
                <span className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: "rgba(0,0,0,0.6)" }}><X size={14} color="#fff" /></span>
              </button>
            </div>
          ))}
          {(room > 0 || progress) && (
            <label htmlFor={inputId} className="aspect-[3/4] rounded-xl flex flex-col items-center justify-center gap-1 text-center px-1 cursor-pointer" style={{ background: tint(C.accent, 6), border: `1.5px dashed ${tint(C.accent, 45)}`, color: C.accent }}>
              <ImagePlus size={20} />
              <span className="text-[0.6875rem] font-semibold">{progress || "បន្ថែមសន្លឹក"}</span>
            </label>
          )}
        </div>
      )}
      <input id={inputId} type="file" multiple accept="application/pdf,image/*" className="hidden" onChange={addFiles} disabled={!!progress} />
      {error && <div className="text-[0.6875rem] mt-1.5" style={{ color: C.red }}>{error}</div>}
    </div>
  );
}
