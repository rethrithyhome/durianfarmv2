import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { C, SHADOW, tint } from "@/lib/tokens";

/**
 * `guard`: for forms. Once something has been typed or picked, tapping
 * outside or ✕ asks before throwing it away. `changed` covers edits that
 * don't come from an input (e.g. a captured GPS position).
 * `wide`: two-column forms on tablets. `side`: docked on the right with
 * no backdrop, so the list next to it can still be used.
 */
export function SheetModal({ title, onClose, children, guard, changed, wide, side }: { title: string; onClose: () => void; children: ReactNode; guard?: boolean; changed?: boolean; wide?: boolean; side?: boolean }) {
  const [touched, setTouched] = useState(false);
  const [asking, setAsking] = useState(false);
  const requestClose = () => { if (guard && (touched || changed)) setAsking(true); else onClose(); };
  const touch = () => { if (guard && !touched) setTouched(true); };

  useEffect(() => {
    if (!side) return;
    // Only when nothing is open on top of the panel.
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector('[aria-modal="true"]')) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [side, onClose]);

  if (side) return createPortal(
    <aside aria-label={title} className="fixed inset-y-0 right-0 z-40 w-[380px] overflow-y-auto no-print" style={{ background: C.card, borderLeft: `1px solid ${C.line}`, boxShadow: SHADOW.float }}>
      <div className="sticky top-0 z-20 flex items-center justify-between px-5 py-2.5 border-b" style={{ background: C.card, borderColor: C.line }}>
        <h3 className="font-bold text-base" style={{ color: C.green }}>{title}</h3>
        <button type="button" onClick={onClose} aria-label="បិទ" className="w-11 h-11 -mr-2 flex items-center justify-center shrink-0">
          <span className="p-1.5 rounded-full" style={{ background: C.bgAlt }}><X size={18} color={C.ink} /></span>
        </button>
      </div>
      <div className="p-5">{children}</div>
    </aside>,
    document.body
  );

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[100] flex items-end sm:items-center sm:justify-center">
      <div data-backdrop className="absolute inset-0" style={{ background: "rgba(20,26,18,0.45)", backdropFilter: "blur(2px)" }} onClick={requestClose} />
      <div className={`relative w-full sm:max-w-lg ${wide ? "tablet:max-w-3xl" : ""} max-h-[88vh] overflow-y-auto rounded-t-[var(--r-lg)] sm:rounded-b-[var(--r-lg)]`} style={{ background: C.card, boxShadow: SHADOW.float }}>
        <div className="flex justify-center pt-2.5 sm:hidden"><div className="w-10 h-1 rounded-full" style={{ background: C.line }} /></div>
        <div className="sticky top-0 z-20 flex items-center justify-between px-5 py-2.5 border-b" style={{ background: C.card, borderColor: C.line }}>
          <h3 className="font-bold text-base" style={{ color: C.green }}>{title}</h3>
          <button type="button" onClick={requestClose} aria-label="បិទ" className="w-11 h-11 -mr-2 flex items-center justify-center shrink-0">
            <span className="p-1.5 rounded-full" style={{ background: C.bgAlt }}><X size={18} color={C.ink} /></span>
          </button>
        </div>
        <div className="p-5" onInput={touch} onChange={touch} style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }}>{children}</div>
      </div>
      {asking && (
        <SheetModal title="មិនទាន់បានរក្សាទុក" onClose={() => setAsking(false)}>
          <p className="text-xs leading-relaxed mb-5" style={{ color: C.inkSoft }}>បើបិទឥឡូវ អ្វីដែលអ្នកបានបំពេញនឹងបាត់។</p>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="flex-1 rounded-xl py-3 text-sm font-semibold" style={{ background: tint(C.red, 10), color: C.red }}>បិទចោល</button>
            <button type="button" onClick={() => setAsking(false)} className="flex-1 rounded-xl py-3 text-sm font-bold" style={{ background: "var(--grad-primary)", color: "#fff" }}>បំពេញបន្ត</button>
          </div>
        </SheetModal>
      )}
    </div>,
    document.body
  );
}
