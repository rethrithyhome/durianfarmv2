import { useState, useSyncExternalStore } from "react";
import { FileCheck2, Share, X } from "lucide-react";
import { fileReady, shareFile } from "@/lib/saveFile";
import { errorMessage } from "@/lib/errors";
import { C } from "@/lib/tokens";

/** "Your file is ready" — the extra tap iOS needs before the share sheet. */
export function FileReadySheet() {
  const file = useSyncExternalStore(fileReady.subscribe, fileReady.get);
  const [error, setError] = useState("");
  if (!file) return null;
  const close = () => { setError(""); fileReady.clear(); };
  const send = async () => {
    try { if (await shareFile(file)) close(); }
    catch (err) { setError("ផ្ញើមិនបាន៖ " + errorMessage(err)); }
  };
  return (
    <div className="no-print fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={close}>
      <div role="dialog" aria-modal="true" aria-label="ឯកសាររួចរាល់" className="w-full max-w-sm rounded-2xl p-5 text-center" style={{ background: C.card, marginBottom: "env(safe-area-inset-bottom)" }} onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-end -mt-3 -mr-3">
          <button onClick={close} aria-label="បិទ" className="w-11 h-11 flex items-center justify-center" style={{ color: C.inkSoft }}><X size={18} /></button>
        </div>
        <FileCheck2 size={34} className="mx-auto" style={{ color: C.paid }} />
        <div className="mt-2 text-sm font-bold" style={{ color: C.ink }}>ឯកសាររួចរាល់</div>
        <div className="mt-1 text-xs break-all" style={{ color: C.inkSoft }}>{file.name}</div>
        {error && <div className="mt-2 text-xs" style={{ color: C.red }}>{error}</div>}
        <button onClick={send} className="mt-4 w-full min-h-12 flex items-center justify-center gap-2 rounded-xl text-sm font-bold" style={{ background: "var(--grad-primary)", color: "#fff" }}>
          <Share size={16} /> ផ្ញើ ឬរក្សាទុក
        </button>
      </div>
    </div>
  );
}
