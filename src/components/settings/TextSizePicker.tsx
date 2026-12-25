import { useState } from "react";
import { C, tint } from "@/lib/tokens";
import { TEXT_SIZES, getTextSize, saveTextSize } from "@/lib/textSize";
import { PayBadge } from "@/components/ui/primitives";

export function TextSizePicker() {
  const [size, setSize] = useState(getTextSize);
  return (
    <div className="rounded-2xl p-4" style={{ background: C.card, border: `1px solid ${C.line}` }}>
      <div className="grid grid-cols-4 gap-2 mb-3">
        {TEXT_SIZES.map((t) => {
          const on = size === t.key;
          return (
            <button key={t.key} aria-pressed={on} onClick={() => { saveTextSize(t.key); setSize(t.key); }}
              className="rounded-xl py-3 flex flex-col items-center justify-end gap-1"
              style={{ background: on ? tint(C.greenMid, 14) : C.bgAlt, border: `2px solid ${on ? C.greenMid : "transparent"}`, color: on ? C.greenMid : C.ink }}>
              {/* px on purpose: the samples show each size, whatever is active */}
              <span className="font-bold leading-none" style={{ fontSize: `${18 * t.scale}px` }}>ក</span>
              <span style={{ fontSize: "12px" }}>{t.label}</span>
            </button>
          );
        })}
      </div>
      <div className="rounded-xl p-3" style={{ background: C.bgAlt }}>
        <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: C.ink }}>ប្រេង/ម៉ាស៊ូត <PayBadge paid={false} /></div>
        <div className="text-[0.65625rem]" style={{ color: C.inkSoft }}>គំរូអក្សរតូច៖ ថ្ងៃទី ឈ្មោះដេប៉ូ លេខវិក្កយបត្រ</div>
        <div className="text-sm font-bold mt-1" style={{ color: C.owed }}>៛450,000</div>
      </div>
      <div className="text-[0.6875rem] mt-3" style={{ color: C.inkSoft }}>កំណត់ចំពោះឧបករណ៍នេះប៉ុណ្ណោះ។ មិនប៉ះពាល់ PDF និងការព្រីនទេ។</div>
    </div>
  );
}
