import { useState } from "react";
import { Printer, X } from "lucide-react";
import { renderPdf, pdfName } from "@/lib/pdf";
import { isIOS, isStandalone } from "@/lib/install";
import { C } from "@/lib/tokens";
import { todayISO } from "@/lib/format";

/** iPhone/iPad apps opened from the Home Screen ignore window.print(),
 * so the print button does nothing there. In that case make a PDF and
 * hand it to the iOS share sheet, which has "Print". */
function printUnsupported(): boolean {
  return isIOS() && isStandalone();
}

/** "បោះពុម្ព" (print) button for pages with a `.print-area`. */
export function PrintButton({ filename = "report", disabled, className, label = "បោះពុម្ព", icon = true }: {
  filename?: string; disabled?: boolean; className?: string; label?: string; icon?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);

  const run = async () => {
    if (!printUnsupported()) { window.print(); return; }
    const el = document.querySelector<HTMLElement>(".print-area");
    if (!el) return;
    setBusy(true);
    try {
      const blob = await renderPdf(el);
      // Building the PDF takes a few seconds, longer than iOS lets a tap
      // open the share sheet, so ask for a second tap once it is ready.
      setFile(new File([blob], pdfName(`${filename}-${todayISO()}`), { type: "application/pdf" }));
    } catch (err) {
      console.error(err);
      alert("រៀបចំការបោះពុម្ពមិនបានទេ — សូមព្យាយាមម្តងទៀត");
    } finally { setBusy(false); }
  };

  const openPrint = async () => {
    if (!file) return;
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); setFile(null); }
      catch (err) { if ((err as Error).name !== "AbortError") console.error(err); }
      return;
    }
    // No file sharing: open the PDF itself; its viewer has Share → Print.
    window.open(URL.createObjectURL(file), "_blank");
    setFile(null);
  };

  return (
    <>
      <button onClick={run} disabled={disabled || busy}
        className={className ?? "shrink-0 whitespace-nowrap flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold disabled:opacity-50"}
        style={{ background: "var(--grad-primary)", color: "#fff" }}>
        {icon && <Printer size={13} />} {busy ? "កំពុងរៀបចំ..." : label}
      </button>
      {file && (
        <div className="no-print fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={() => setFile(null)}>
          <div className="w-full max-w-sm rounded-2xl p-5 text-center" style={{ background: C.card }} onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-end -mt-2 -mr-2">
              <button onClick={() => setFile(null)} aria-label="បិទ" className="p-1.5" style={{ color: C.inkSoft }}><X size={18} /></button>
            </div>
            <Printer size={34} className="mx-auto" style={{ color: C.green }} />
            <div className="mt-2 text-sm font-bold" style={{ color: C.ink }}>ឯកសាររួចរាល់សម្រាប់បោះពុម្ព</div>
            <div className="mt-1 text-xs leading-relaxed" style={{ color: C.inkSoft }}>
              ចុចប៊ូតុងខាងក្រោម រួចជ្រើស <b>«បោះពុម្ព / Print»</b> ក្នុងផ្ទាំងដែលលោតឡើង
            </div>
            <button onClick={openPrint} className="mt-4 w-full flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold" style={{ background: "var(--grad-primary)", color: "#fff" }}>
              <Printer size={16} /> បោះពុម្ព
            </button>
          </div>
        </div>
      )}
    </>
  );
}
