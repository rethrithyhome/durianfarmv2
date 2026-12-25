import { useState } from "react";
import { Download, Share, PlusSquare, X, CheckCircle2, Smartphone } from "lucide-react";
import { useInstallApp } from "@/lib/install";
import { C, tint } from "@/lib/tokens";
import { SheetModal } from "./SheetModal";
import { PrimaryButton } from "./primitives";

const DISMISS_KEY = "durian-install-dismissed";

function IOSSteps() {
  const step = (n: number, body: React.ReactNode) => (
    <div className="flex items-start gap-3">
      <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-[0.6875rem] font-bold" style={{ background: "var(--grad-primary)", color: "#fff" }}>{n}</div>
      <div className="text-xs pt-0.5" style={{ color: C.ink }}>{body}</div>
    </div>
  );
  return (
    <div className="space-y-3">
      {step(1, <>បើកគេហទំព័រនេះក្នុង <b>Safari</b></>)}
      {step(2, <span className="inline-flex items-center gap-1 flex-wrap">ចុចប៊ូតុង Share <Share size={15} color={C.blue} /> នៅខាងក្រោមអេក្រង់</span>)}
      {step(3, <span className="inline-flex items-center gap-1 flex-wrap">ជ្រើស <PlusSquare size={15} color={C.ink} /> <b>Add to Home Screen</b> (បន្ថែមទៅអេក្រង់ដើម)</span>)}
      {step(4, <>ចុច <b>Add</b> នៅជ្រុងខាងលើ — icon ចំការនឹងលេចលើអេក្រង់ទូរស័ព្ទ</>)}
    </div>
  );
}

/** Card offering to install the app to the phone's home screen.
 * `dismissible` cards (Home page) can be hidden for good; the Settings
 * version always shows, including an "already installed" state. */
export function InstallAppCard({ dismissible = false }: { dismissible?: boolean }) {
  const { kind, installed, install } = useInstallApp();
  const [dismissed, setDismissed] = useState(() => dismissible && localStorage.getItem(DISMISS_KEY) === "1");
  const [showIOS, setShowIOS] = useState(false);

  if (dismissible && (dismissed || !kind)) return null;

  if (installed) {
    return (
      <div className="rounded-2xl p-4 flex items-center gap-3" style={{ background: C.card, border: `1px solid ${C.line}` }}>
        <CheckCircle2 size={20} color={C.greenMid} />
        <div className="text-xs" style={{ color: C.ink }}>App ត្រូវបានដំឡើងលើឧបករណ៍នេះរួចហើយ</div>
      </div>
    );
  }

  return (
    <div className="relative rounded-2xl p-4" style={{ background: `linear-gradient(135deg, ${tint(C.greenMid, 14)}, ${tint(C.gold, 18)})`, border: `1px solid ${tint(C.greenMid, 25)}` }}>
      {dismissible && (
        <button aria-label="បិទ" onClick={() => { localStorage.setItem(DISMISS_KEY, "1"); setDismissed(true); }} className="absolute top-2 right-2 p-1.5"><X size={14} color={C.inkSoft} /></button>
      )}
      <div className="flex items-center gap-3">
        <img src="/apple-touch-icon.png" alt="" className="w-12 h-12 rounded-xl shrink-0" style={{ boxShadow: "0 2px 6px rgba(0,0,0,0.15)" }} />
        <div className="flex-1 min-w-0 pr-4">
          <div className="text-sm font-bold" style={{ color: C.green }}>ដំឡើងជា App លើទូរស័ព្ទ</div>
          <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>បើកលឿន ពេញអេក្រង់ ប្រើបានពេលគ្មានអ៊ីនធឺណិត</div>
        </div>
      </div>
      {kind === "prompt" && (
        <div className="mt-3"><PrimaryButton full onClick={() => { void install(); }}><Download size={15} /> ដំឡើងឥឡូវ</PrimaryButton></div>
      )}
      {kind === "ios" && (
        <div className="mt-3"><PrimaryButton full onClick={() => setShowIOS(true)}><Smartphone size={15} /> របៀបដំឡើងលើ iPhone</PrimaryButton></div>
      )}
      {kind === null && (
        <div className="text-[0.6875rem] mt-3" style={{ color: C.inkSoft }}>
          បើកតាម <b>Chrome</b> (Android) ឬ <b>Safari</b> (iPhone) លើទូរស័ព្ទ រួចចុចម៉ឺនុយ ⋮ → <b>Install app / Add to Home screen</b>
        </div>
      )}
      {showIOS && (
        <SheetModal title="ដំឡើងលើ iPhone / iPad" onClose={() => setShowIOS(false)}>
          <IOSSteps />
          <div className="mt-5"><PrimaryButton full onClick={() => setShowIOS(false)}>យល់ហើយ</PrimaryButton></div>
        </SheetModal>
      )}
    </div>
  );
}
