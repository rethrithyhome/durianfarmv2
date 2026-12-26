import { useState } from "react";
import { FileDown } from "lucide-react";
import { downloadPdf } from "@/lib/pdf";
import { C } from "@/lib/tokens";
import { todayISO } from "@/lib/format";

/** "PDF" button for print pages: saves the page's `.print-area` as an
 * A4 PDF file (to share on Telegram, keep, or print later). */
export function PdfButton({ filename, dated = true, disabled, className, label = "PDF" }: { filename: string; dated?: boolean; disabled?: boolean; className?: string; label?: string }) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    const el = document.querySelector<HTMLElement>(".print-area");
    if (!el) return;
    setBusy(true);
    try {
      await downloadPdf(el, dated ? `${filename}-${todayISO()}` : filename);
    } catch (err) {
      console.error(err);
      alert("បង្កើត PDF មិនបានទេ — សូមព្យាយាមម្តងទៀត ឬប្រើ «បោះពុម្ព» → Save as PDF");
    } finally { setBusy(false); }
  };
  return (
    <button onClick={run} disabled={disabled || busy} className={className ?? "shrink-0 whitespace-nowrap flex items-center gap-1.5 rounded-full px-3 min-h-11 text-[0.6875rem] font-semibold disabled:opacity-50"} style={{ background: C.bgAlt, color: C.green }}>
      <FileDown size={13} /> {busy ? "កំពុងបង្កើត..." : label}
    </button>
  );
}
