import { useState } from "react";
import { Camera, ImageIcon } from "lucide-react";
import { SheetModal } from "@/components/ui/SheetModal";
import { Field, inputCls, inputStyle } from "@/components/ui/primitives";
import { decodeQrFromFile, extractTreeLookup } from "@/lib/qr";
import { useLiveQrScanner } from "@/hooks/useLiveQrScanner";
import { C, tint } from "@/lib/tokens";
import type { Tree } from "@/types/domain";

interface Props {
  trees: Tree[];
  onClose: () => void;
  onFound: (treeId: string) => void;
}

/** Scan a tree's QR sticker: live camera first (just point at the code),
 * with "take/choose a photo" and typing the code as fallbacks. */
export function ScanQRModal({ trees, onClose, onFound }: Props) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [manualCode, setManualCode] = useState("");
  const [done, setDone] = useState(false);

  /** Returns the tree id for a scanned text, or null if it isn't ours. */
  const resolveTreeId = (text: string): string | null => {
    const { treeId, code } = extractTreeLookup(text);
    // A deep link carries the id: open it even if this list hasn't got it
    // (e.g. still loading) — the tree page shows "not found" if it's bad.
    if (treeId) return treeId;
    if (code) return trees.find((t) => t.code.trim().toLowerCase() === code.trim().toLowerCase())?.id ?? null;
    return null;
  };

  const accept = (text: string): boolean => {
    const id = resolveTreeId(text);
    if (!id) { setError("កូដ QR នេះមិនមែនជាកូដដើមទុរេនក្នុងប្រព័ន្ធទេ"); return false; }
    if (navigator.vibrate) navigator.vibrate(60);
    setDone(true);
    onFound(id);
    return true;
  };

  const { videoRef, error: camError, ready } = useLiveQrScanner({ active: !done, onDecoded: accept });

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true); setError("");
    try {
      const { text } = await decodeQrFromFile(file, setStatus);
      accept(text);
    } catch (err) {
      setError(err instanceof Error ? err.message : "មិនអាចស្កេនបានទេ សូមព្យាយាមម្តងទៀត");
    } finally { setBusy(false); setStatus(""); }
  };

  const submitManual = () => {
    if (!manualCode.trim()) return;
    const tree = trees.find((t) => t.code.trim().toLowerCase() === manualCode.trim().toLowerCase());
    if (!tree) { setError("រកមិនឃើញដើមទុរេនដែលមានលេខកូដនេះទេ"); return; }
    onFound(tree.id);
  };

  return (
    <SheetModal title="ស្កេនកូដ QR" onClose={onClose}>
      {!camError ? (
        <div className="relative w-full overflow-hidden rounded-2xl mb-3" style={{ aspectRatio: "1", background: "#000" }}>
          <video ref={videoRef} playsInline muted autoPlay className="absolute inset-0 w-full h-full object-cover" />
          {/* Aiming frame */}
          <div className="absolute inset-[14%] rounded-2xl pointer-events-none" style={{ border: "3px solid rgba(255,255,255,0.9)", boxShadow: "0 0 0 9999px rgba(0,0,0,0.35)" }} />
          <div className="absolute bottom-2 left-0 right-0 text-center text-[0.6875rem] font-medium" style={{ color: "#fff" }}>
            {ready ? "ដាក់កូដ QR ក្នុងប្រអប់ — នឹងស្កេនដោយស្វ័យប្រវត្តិ" : "កំពុងបើកកាមេរ៉ា..."}
          </div>
        </div>
      ) : (
        <div className="rounded-xl px-3 py-2.5 text-[0.6875rem] mb-3" style={{ background: tint(C.goldDeep, 12), color: C.brown }}>{camError}</div>
      )}

      {error && <div className="rounded-xl px-3 py-2.5 text-[0.6875rem] mb-3" style={{ background: tint(C.red, 10), color: C.red }}>{error}</div>}

      <label className="block w-full mb-4">
        <div className="w-full rounded-xl px-4 py-3 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer" style={camError ? { background: "var(--grad-primary)", color: "#fff", opacity: busy ? 0.7 : 1 } : { background: C.bgAlt, color: C.green, border: `1px solid ${C.line}`, opacity: busy ? 0.7 : 1 }}>
          {camError ? <Camera size={16} /> : <ImageIcon size={16} />} {busy ? (status || "កំពុងស្កេន...") : "ថតរូប ឬជ្រើសរូបកូដ QR"}
        </div>
        <input type="file" accept="image/*" className="hidden" onChange={handleFile} disabled={busy} />
      </label>

      <div className="flex items-center gap-2 mb-4"><div className="flex-1 h-px" style={{ background: C.line }} /><span className="text-[0.65625rem]" style={{ color: C.inkSoft }}>ឬ</span><div className="flex-1 h-px" style={{ background: C.line }} /></div>
      <Field label="វាយបញ្ចូលលេខកូដដើមដោយដៃ">
        <div className="flex gap-2">
          <input value={manualCode} onChange={(e) => setManualCode(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") submitManual(); }} placeholder="ឧ. A-001" className={`${inputCls} flex-1`} style={inputStyle} />
          <button onClick={submitManual} className="rounded-xl px-4 text-xs font-semibold" style={{ background: C.bgAlt, color: C.green }}>ស្វែងរក</button>
        </div>
      </Field>
      <div className="text-[0.65625rem] mt-1" style={{ color: C.inkSoft }}>
        គន្លឹះ៖ ក៏អាចស្កេនស្ទីគ័រលើដើមដោយកាមេរ៉ាធម្មតារបស់ទូរស័ព្ទបានដែរ — វានឹងបើកទំព័រដើមនោះដោយផ្ទាល់។
      </div>
    </SheetModal>
  );
}
