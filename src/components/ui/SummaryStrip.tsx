import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { C, R, SHADOW } from "@/lib/tokens";

export interface SummaryItem { label: string; value: ReactNode; sub?: string; color?: string; onClick?: () => void }

/** Two or three key figures in one low card, so the list below starts higher. */
export function SummaryStrip({ items, className = "mb-3" }: { items: SummaryItem[]; className?: string }) {
  return (
    <div className={`flex overflow-hidden ${className}`} style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: R.lg, boxShadow: SHADOW.card }}>
      {items.map((it, i) => {
        const Tag = it.onClick ? "button" : "div";
        return (
          <Tag key={it.label} onClick={it.onClick} className="flex-1 min-w-0 px-3.5 py-2.5 text-left flex items-center gap-1" style={{ borderLeft: i ? `1px solid ${C.line}` : undefined }}>
            <div className="flex-1 min-w-0">
              <div className="text-[0.6875rem] truncate" style={{ color: C.inkSoft }}>{it.label}</div>
              <div className="text-base font-bold leading-snug break-words" style={{ color: it.color ?? C.ink }}>{it.value}</div>
              {it.sub && <div className="text-[0.6875rem] truncate" style={{ color: C.inkSoft }}>{it.sub}</div>}
            </div>
            {it.onClick && <ChevronRight size={15} color={C.inkSoft} className="shrink-0" />}
          </Tag>
        );
      })}
    </div>
  );
}
