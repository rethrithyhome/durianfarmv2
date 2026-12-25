import { useState, type ReactNode } from "react";
import { MoreHorizontal, type LucideIcon } from "lucide-react";
import { SheetModal } from "./SheetModal";
import { C, tint } from "@/lib/tokens";

export interface RowAction { label: string; icon: LucideIcon; onClick: () => void; danger?: boolean }

/**
 * A ⋯ button that opens a sheet of large, labelled actions. Used on list
 * rows instead of small edit/delete icons side by side, which were easy
 * to mix up. Renders nothing when there is nothing to do.
 */
export function RowMenu({ title, actions, trigger }: {
  title: string;
  actions: (RowAction | false | undefined)[];
  /** Replaces the plain ⋯ button. */
  trigger?: { className: string; style: React.CSSProperties; children: ReactNode };
}) {
  const [open, setOpen] = useState(false);
  const list = actions.filter((a): a is RowAction => !!a);
  if (list.length === 0) return null;
  return (
    <>
      <button type="button" aria-label={trigger ? undefined : `ជម្រើស ${title}`} aria-haspopup="dialog" onClick={(e) => { e.stopPropagation(); setOpen(true); }}
        className={trigger?.className ?? "w-11 h-11 -my-2 -mr-2 rounded-full flex items-center justify-center shrink-0"} style={trigger?.style}>
        {trigger?.children ?? <MoreHorizontal size={18} color={C.inkSoft} />}
      </button>
      {open && (
        <SheetModal title={title} onClose={() => setOpen(false)}>
          <div className="space-y-2">
            {list.map((a) => (
              <button key={a.label} onClick={() => { setOpen(false); a.onClick(); }} className="w-full min-h-12 flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold"
                style={{ background: a.danger ? tint(C.red, 10) : C.bgAlt, color: a.danger ? C.red : C.ink }}>
                <a.icon size={18} className="shrink-0" color={a.danger ? C.red : C.greenMid} /> {a.label}
              </button>
            ))}
          </div>
        </SheetModal>
      )}
    </>
  );
}
