import type { ReactNode } from "react";
import { C, R, SHADOW, tint } from "@/lib/tokens";

export interface Column<T> { key: string; label: string; right?: boolean; className?: string; cell: (row: T) => ReactNode }

/** Desktop list: one line per record; the whole row opens it. `group`
 * returns a heading to print above the first row of each group. */
export function DataTable<T extends { id: string }>({ columns, rows, onOpen, group, activeId }: { columns: Column<T>[]; rows: T[]; onOpen: (row: T) => void; group?: (row: T) => string; activeId?: string }) {
  const align = (c: Column<T>) => (c.right ? "text-right" : "text-left");
  return (
    <div className="overflow-x-auto" style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: R.lg, boxShadow: SHADOW.card }}>
      <table className="w-full text-xs" style={{ color: C.ink }}>
        <thead>
          <tr style={{ background: C.bgAlt, color: C.inkSoft }}>
            {columns.map((c) => <th key={c.key} scope="col" className={`px-3 xl:px-4 py-2.5 font-semibold whitespace-nowrap ${align(c)} ${c.className ?? ""}`}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.flatMap((row, i) => {
            const g = group?.(row);
            const head = g !== undefined && (i === 0 || group?.(rows[i - 1]) !== g) ? <tr key={`g-${g}`}><td colSpan={columns.length} className="px-4 pt-4 pb-1.5 font-bold" style={{ color: C.greenMid }}>{g}</td></tr> : null;
            return [head, (
              <tr key={row.id} tabIndex={0} onClick={() => onOpen(row)} onKeyDown={(e) => { if (e.key === "Enter") onOpen(row); }} aria-selected={activeId === row.id || undefined} className="data-row cursor-pointer" style={{ borderTop: `1px solid ${tint(C.line, 70)}`, background: activeId === row.id ? tint(C.accent, 12) : undefined }}>
                {columns.map((c) => <td key={c.key} className={`px-3 xl:px-4 py-2.5 ${align(c)} ${c.className ?? ""}`}>{c.cell(row)}</td>)}
              </tr>
            )];
          })}
        </tbody>
      </table>
    </div>
  );
}
