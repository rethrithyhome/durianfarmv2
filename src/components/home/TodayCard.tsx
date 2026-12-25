import { CheckCircle2, ChevronRight, type LucideIcon } from "lucide-react";
import { KH_MONTHS } from "@/lib/format";
import { C, R, SHADOW, tint } from "@/lib/tokens";

export interface TodayItem { key: string; icon: LucideIcon; label: string; detail?: string; tone: string; done?: boolean; onClick: () => void }

const DAYS = ["អាទិត្យ", "ចន្ទ", "អង្គារ", "ពុធ", "ព្រហស្បតិ៍", "សុក្រ", "សៅរ៍"];

/** What needs doing today, first thing on the home page. */
export function TodayCard({ items }: { items: TodayItem[] }) {
  const now = new Date();
  const open = items.filter((i) => !i.done).length;
  return (
    <div className="overflow-hidden" style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: R.lg, boxShadow: SHADOW.card }}>
      <div className="flex items-baseline justify-between gap-2 px-4 pt-3.5 pb-1.5">
        <h2 className="text-sm font-bold" style={{ color: C.green }}>ថ្ងៃ{DAYS[now.getDay()]} {now.getDate()} {KH_MONTHS[now.getMonth()]}</h2>
        {open > 0 && <span className="text-[0.6875rem] shrink-0" style={{ color: C.inkSoft }}>ត្រូវធ្វើ {open}</span>}
      </div>
      {items.length === 0 ? (
        <div className="flex items-center gap-2 px-4 pt-1 pb-4 text-xs" style={{ color: C.paid }}><CheckCircle2 size={16} /> គ្មានអ្វីបន្ទាន់ទេ</div>
      ) : items.map((it, i) => {
        const Icon = it.done ? CheckCircle2 : it.icon;
        const tone = it.done ? C.paid : it.tone;
        return (
          <button key={it.key} onClick={it.onClick} className="w-full min-h-14 flex items-center gap-3 px-4 py-2 text-left" style={{ borderTop: i ? `1px solid ${C.line}` : undefined }}>
            <span className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ background: tint(tone, 12) }}><Icon size={17} color={tone} /></span>
            <span className="flex-1 min-w-0">
              <span className="block text-[0.8125rem] font-semibold" style={{ color: C.ink }}>{it.label}</span>
              {it.detail && <span className="block text-[0.6875rem]" style={{ color: it.done ? C.inkSoft : tone }}>{it.detail}</span>}
            </span>
            <ChevronRight size={16} color={C.inkSoft} className="shrink-0" />
          </button>
        );
      })}
    </div>
  );
}
