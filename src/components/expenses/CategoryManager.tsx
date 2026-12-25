import { useState } from "react";
import { Check, Lock, Pencil, Plus, Trash2, X } from "lucide-react";
import { SheetModal } from "@/components/ui/SheetModal";
import { inputCls, inputStyle } from "@/components/ui/primitives";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useCategoryOptions, useDeleteExpenseCategory, useSaveExpenseCategory } from "@/hooks/useVendors";
import { LOCKED_EXPENSE_CATEGORIES } from "@/lib/constants";
import { errorMessage } from "@/lib/errors";
import { C, tint } from "@/lib/tokens";
import type { Expense } from "@/types/domain";

/** Add, rename and remove the farm's expense categories. A category that
 * is still used by an expense can't be deleted (rename it instead), and
 * the ones the app itself relies on (payroll's "labor", the "other"
 * fallback) can be renamed but never deleted. */
export function CategoryManager({ expenses, canDelete, onClose }: { expenses: Expense[]; canDelete: boolean; onClose: () => void }) {
  const confirm = useConfirm();
  const { defs } = useCategoryOptions(true);
  const saveM = useSaveExpenseCategory();
  const deleteM = useDeleteExpenseCategory();
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState("");

  const usage = new Map<string, number>();
  for (const e of expenses) usage.set(e.category, (usage.get(e.category) ?? 0) + 1);

  const run = async (fn: () => Promise<unknown>) => {
    setError("");
    try { await fn(); }
    catch (err) { setError(!navigator.onLine ? "ត្រូវការអ៊ីនធឺណិត ដើម្បីកែប្រភេទចំណាយ" : errorMessage(err)); }
  };
  const isDup = (name: string, exceptId?: string) =>
    defs.some((d) => d.id !== exceptId && d.name.trim().toLowerCase() === name.trim().toLowerCase());

  const add = () => run(async () => {
    const name = newName.trim();
    if (!name) return;
    if (isDup(name)) { setError(`ប្រភេទ "${name}" មានរួចហើយ`); return; }
    const maxOrder = defs.reduce((m, d) => Math.max(m, d.sortOrder), 0);
    await saveM.mutateAsync({ name, sortOrder: maxOrder + 1 });
    setNewName("");
  });
  const saveRename = () => run(async () => {
    if (!editing) return;
    const def = defs.find((d) => d.id === editing.id);
    const name = editing.name.trim();
    if (!def || !name) return;
    if (isDup(name, def.id)) { setError(`ប្រភេទ "${name}" មានរួចហើយ`); return; }
    await saveM.mutateAsync({ ...def, name });
    setEditing(null);
  });

  return (
    <SheetModal title="គ្រប់គ្រងប្រភេទចំណាយ" onClose={onClose}>
      <div className="flex gap-2 mb-4">
        <input value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add(); }} placeholder="ឈ្មោះប្រភេទថ្មី..." className={inputCls} style={inputStyle} />
        <button onClick={add} disabled={!newName.trim() || saveM.isPending} className="shrink-0 flex items-center gap-1 rounded-xl px-3 text-xs font-semibold disabled:opacity-50" style={{ background: "var(--grad-primary)", color: "#fff" }}><Plus size={14} /> បន្ថែម</button>
      </div>
      {error && <div className="text-[0.6875rem] mb-3" style={{ color: C.red }}>{error}</div>}
      <div className="space-y-1.5">
        {defs.map((d) => {
          const used = usage.get(d.key) ?? 0;
          const locked = LOCKED_EXPENSE_CATEGORIES.includes(d.key);
          const isEditing = editing?.id === d.id;
          return (
            <div key={d.id} className="flex items-center gap-2 rounded-xl px-3 py-2" style={{ background: C.bgAlt }}>
              {isEditing ? (
                <>
                  <input value={editing.name} onChange={(e) => setEditing({ id: d.id, name: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") saveRename(); }} autoFocus className="flex-1 min-w-0 rounded-lg px-2 py-1 text-sm outline-none" style={{ background: C.card, border: `1px solid ${C.line}`, color: C.ink }} />
                  <button aria-label="រក្សាទុកឈ្មោះ" onClick={saveRename} className="p-1.5 rounded-lg" style={{ background: tint(C.greenMid, 14) }}><Check size={14} color={C.greenMid} /></button>
                  <button aria-label="បោះបង់" onClick={() => setEditing(null)} className="p-1.5 rounded-lg"><X size={14} color={C.inkSoft} /></button>
                </>
              ) : (
                <>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium truncate flex items-center gap-1" style={{ color: C.ink }}>{d.name}{locked && <Lock size={10} color={C.inkSoft} />}</div>
                    <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>{used > 0 ? `ប្រើក្នុង ${used} ចំណាយ` : "មិនទាន់ប្រើ"}</div>
                  </div>
                  <button onClick={() => { setError(""); setEditing({ id: d.id, name: d.name }); }} aria-label="ប្តូរឈ្មោះ" className="w-11 h-11 -my-2 flex items-center justify-center shrink-0"><Pencil size={13} color={C.inkSoft} /></button>
                  {canDelete && (
                    <button
                      disabled={locked || used > 0 || deleteM.isPending}
                      title={locked ? "ប្រភេទប្រព័ន្ធ មិនអាចលុបបាន" : used > 0 ? "កំពុងប្រើ — អាចប្តូរឈ្មោះបាន តែមិនអាចលុប" : "លុប"}
                      onClick={async () => {
                        if (await confirm({ title: "លុបប្រភេទចំណាយ?", message: `លុបប្រភេទ "${d.name}"?`, confirmLabel: "លុប", danger: true }))
                          run(() => deleteM.mutateAsync(d.id));
                      }}
                      aria-label="លុប" className="w-11 h-11 -my-2 -mr-2 flex items-center justify-center shrink-0 disabled:opacity-30"
                    ><Trash2 size={13} color={C.red} /></button>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="text-[0.65625rem] mt-3" style={{ color: C.inkSoft }}>
        ប្រភេទដែលកំពុងប្រើ មិនអាចលុបបានទេ (ដើម្បីកុំឲ្យបាត់ប្រវត្តិ) — តែអាចប្តូរឈ្មោះបាន។
      </div>
    </SheetModal>
  );
}
