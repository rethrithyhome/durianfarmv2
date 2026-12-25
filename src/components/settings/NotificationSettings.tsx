import { useEffect, useState } from "react";
import { Bell, BellOff, Send } from "lucide-react";
import { enablePush, disablePush, isPushEnabled, pushSupported, getPushPermissionState, sendTestPush, needsHomeScreenInstall } from "@/lib/push";
import { errorMessage } from "@/lib/errors";
import { useToast } from "@/components/ui/Toast";
import { C, tint } from "@/lib/tokens";

const WHAT = [
  "🔴 អតិថិជនជំពាក់ហួសថ្ងៃកំណត់ ឬត្រូវប្រមូលថ្ងៃនេះ/ស្អែក",
  "📤 បំណុលដេប៉ូដល់ថ្ងៃត្រូវបង់",
  "💵 ថ្ងៃបើកប្រាក់ខែ និងកម្មករដែលមិនទាន់បានបង់",
  "⚠️ ប្រភេទចំណាយដែលទើបលើសថវិកា",
];

export function NotificationSettings({ farmId }: { farmId?: string }) {
  const toast = useToast();
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState("");
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");

  useEffect(() => {
    isPushEnabled().then(setEnabled);
    getPushPermissionState().then(setPermission);
  }, []);

  const toggle = async () => {
    setBusy(true); setError("");
    try {
      if (enabled) { await disablePush(); setEnabled(false); }
      else { await enablePush(farmId); setEnabled(true); toast.success("បានបើកការរំលឹកលើឧបករណ៍នេះ"); }
      setPermission(await getPushPermissionState());
    } catch (err) {
      setError(errorMessage(err));
    } finally { setBusy(false); }
  };

  const test = async () => {
    setTesting(true); setError("");
    try {
      const r = await sendTestPush();
      if (r.sent > 0) toast.success(`បានផ្ញើសាកល្បងទៅ ${r.sent} ឧបករណ៍`);
      else setError("រកមិនឃើញឧបករណ៍ដែលបើកការរំលឹកទេ — សូមបិទ ហើយបើកម្តងទៀត");
    } catch (err) {
      setError(errorMessage(err));
    } finally { setTesting(false); }
  };

  const card = { background: C.card, border: `1px solid ${C.line}` };

  if (needsHomeScreenInstall()) {
    return (
      <div className="rounded-2xl p-4 text-[0.6875rem] space-y-1.5" style={card}>
        <div className="text-sm font-semibold" style={{ color: C.green }}>ត្រូវដំឡើង App ជាមុនសិន</div>
        <div style={{ color: C.inkSoft }}>
          លើ iPhone/iPad ការរំលឹកដំណើរការតែពេលបើកពី icon លើអេក្រង់ដើមប៉ុណ្ណោះ។
          នៅ Safari ចុច <b>ចែករំលែក ⬆︎</b> → <b>បន្ថែមទៅអេក្រង់ដើម</b> រួចបើក App ពី icon នោះ ហើយត្រឡប់មកទីនេះវិញ។
        </div>
      </div>
    );
  }

  if (!pushSupported()) {
    return (
      <div className="rounded-2xl p-4" style={card}>
        <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>ឧបករណ៍/browser នេះមិនគាំទ្រការជូនដំណឹងទេ</div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-2xl p-4" style={card}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: tint(C.goldDeep, 12) }}>
              {enabled ? <Bell size={16} color={C.goldDeep} /> : <BellOff size={16} color={C.goldDeep} />}
            </div>
            <div>
              <div className="text-sm font-semibold" style={{ color: C.green }}>រំលឹកលើឧបករណ៍នេះ</div>
              <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>{enabled ? "បើក — នឹងទទួលការរំលឹកម៉ោង ៧ ព្រឹក" : "បិទ"}</div>
            </div>
          </div>
          <button
            onClick={toggle}
            disabled={busy || permission === "denied"}
            aria-label="បើក/បិទការរំលឹក"
            className="relative w-12 h-7 rounded-full shrink-0 disabled:opacity-50"
            style={{ background: enabled ? C.greenMid : C.line }}
          >
            <span className="absolute top-0.5 w-6 h-6 rounded-full bg-white transition-transform" style={{ left: 2, transform: enabled ? "translateX(20px)" : "translateX(0)", boxShadow: "0 1px 3px rgba(0,0,0,0.3)" }} />
          </button>
        </div>
        {busy && <div className="text-[0.65625rem] mt-2" style={{ color: C.inkSoft }}>កំពុងភ្ជាប់...</div>}
        {permission === "denied" && (
          <div className="text-[0.65625rem] mt-2" style={{ color: C.red }}>ការជូនដំណឹងត្រូវបានទប់ស្កាត់ — សូមអនុញ្ញាតក្នុងការកំណត់ browser/ទូរស័ព្ទ</div>
        )}
        {error && <div className="text-[0.65625rem] mt-2" style={{ color: C.red }}>{error}</div>}
        {enabled && (
          <button onClick={test} disabled={testing} className="w-full mt-3 flex items-center justify-center gap-1.5 rounded-xl py-2 text-[0.6875rem] font-semibold disabled:opacity-50" style={{ background: C.bgAlt, color: C.green }}>
            <Send size={13} /> {testing ? "កំពុងផ្ញើ..." : "ផ្ញើសាកល្បង"}
          </button>
        )}
      </div>

      <div className="rounded-2xl p-4 text-[0.6875rem]" style={card}>
        <div className="font-semibold mb-2" style={{ color: C.ink }}>រៀងរាល់ព្រឹក ម៉ោង ៧ នឹងរំលឹកពី៖</div>
        <ul className="space-y-1" style={{ color: C.inkSoft }}>
          {WHAT.map((w) => <li key={w}>{w}</li>)}
        </ul>
        <div className="mt-2" style={{ color: C.inkSoft }}>បើគ្មានអ្វីត្រូវរំលឹក នឹងមិនផ្ញើទេ។ ត្រូវបើកលើឧបករណ៍នីមួយៗដាច់ដោយឡែក។</div>
      </div>
    </div>
  );
}
