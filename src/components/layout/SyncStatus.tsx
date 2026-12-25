import { useState } from "react";
import { WifiOff, AlertCircle, RefreshCw, Trash2, CloudUpload } from "lucide-react";
import { SheetModal } from "@/components/ui/SheetModal";
import { PrimaryButton } from "@/components/ui/primitives";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { C, tint } from "@/lib/tokens";
import type { useOnlineSync } from "@/hooks/useOnlineSync";

type Sync = ReturnType<typeof useOnlineSync>;

const RESOURCE_LABEL: Record<string, string> = {
  workers: "កម្មករ", trees: "ដើមទុរេន", careLogs: "ការថែទាំ", cycles: "វដ្តផ្លែ", events: "ទិន្នផល",
  expenses: "ចំណាយ", locations: "ទីតាំងលក់", customers: "អតិថិជន", sales: "ការលក់",
};
const ACTION_LABEL: Record<string, string> = { create: "បន្ថែម", update: "កែ", delete: "លុប" };

function describe(payload: Record<string, unknown>): string {
  const bits = [payload.name, payload.code, payload.category, payload.note, payload.invoiceNo]
    .filter((x) => typeof x === "string" && x.trim()) as string[];
  const amt = typeof payload.amount === "number" ? `${payload.amount.toLocaleString()}${payload.currency === "USD" ? " $" : " ៛"}` : "";
  return [bits[0], amt].filter(Boolean).join(" · ");
}

/** Header badge for offline / unsynced writes; tap it to see what's
 * waiting, retry now, or discard a write the server keeps rejecting. */
export function SyncStatus({ sync }: { sync: Sync }) {
  const [open, setOpen] = useState(false);
  const confirm = useConfirm();
  const { online, pending, failed, items, syncing, syncNow, discard } = sync;
  if (online && pending === 0) return null;

  const tone = failed > 0 ? C.red : !online ? C.goldDeep : C.greenMid;
  const label = failed > 0 ? `មិនទាន់បញ្ជូន ${failed}` : !online ? `គ្មានអ៊ីនធឺណិត${pending > 0 ? ` · ${pending}` : ""}` : `កំពុងបញ្ជូន ${pending}...`;
  const Icon = failed > 0 ? AlertCircle : !online ? WifiOff : CloudUpload;

  return (
    <>
      <button onClick={() => setOpen(true)} className="shrink-0 flex items-center gap-1 rounded-full px-2.5 min-h-9 text-[0.6875rem] font-semibold" style={{ background: tint(tone, 14), color: tone }}>
        <Icon size={13} /> {label}
      </button>
      {open && (
        <SheetModal title="ទិន្នន័យមិនទាន់បញ្ជូន" onClose={() => setOpen(false)}>
          <div className="rounded-xl p-3 text-[0.6875rem] mb-3" style={{ background: tint(C.blue, 8), color: C.brown }}>
            {!online
              ? "ទូរស័ព្ទគ្មានអ៊ីនធឺណិត — ទិន្នន័យខាងក្រោមរក្សាទុកក្នុងទូរស័ព្ទ ហើយនឹងបញ្ជូនដោយស្វ័យប្រវត្តិ ពេលមានអ៊ីនធឺណិតវិញ។ កុំលុប App ឬសម្អាតទិន្នន័យ Browser មុនពេលបញ្ជូនរួច។"
              : "ទិន្នន័យទាំងនេះនឹងបញ្ជូនដោយស្វ័យប្រវត្តិ។ ធាតុពណ៌ក្រហម ត្រូវបានម៉ាស៊ីនមេបដិសេធ — សូមមើលមូលហេតុ រួចសាកម្តងទៀត ឬលុបចោល។"}
          </div>
          {items.length === 0 ? (
            <div className="text-[0.75rem] text-center py-6" style={{ color: C.inkSoft }}>បញ្ជូនរួចរាល់ទាំងអស់ ✓</div>
          ) : (
            <div className="space-y-2 mb-4">
              {items.map((m) => (
                <div key={m.id} className="rounded-xl p-3 flex items-start gap-2.5" style={{ background: C.card, border: `1px solid ${m.error ? tint(C.red, 40) : C.line}` }}>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold" style={{ color: C.ink }}>
                      {ACTION_LABEL[m.action] ?? m.action} {RESOURCE_LABEL[m.resource] ?? m.resource}
                    </div>
                    <div className="text-[0.65625rem] truncate" style={{ color: C.inkSoft }}>
                      {describe(m.payload ?? {}) || "—"} · {new Date(m.createdAt).toLocaleString("km", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </div>
                    {m.error && <div className="text-[0.65625rem] mt-1 break-words" style={{ color: C.red }}>{m.error}</div>}
                  </div>
                  <button
                    aria-label="លុបចោល"
                    onClick={async () => { if (await confirm({ title: "លុបចោលធាតុនេះ?", message: "ការផ្លាស់ប្តូរនេះនឹងមិនត្រូវបានរក្សាទុកក្នុងប្រព័ន្ធទេ។", confirmLabel: "លុបចោល", danger: true })) discard(m.id); }}
                    className="w-11 h-11 -my-2 -mr-2 flex items-center justify-center shrink-0"
                  >
                    <Trash2 size={14} color={C.red} />
                  </button>
                </div>
              ))}
            </div>
          )}
          {items.length > 0 && (
            <PrimaryButton full onClick={() => syncNow()} disabled={!online || syncing}>
              <RefreshCw size={14} /> {syncing ? "កំពុងបញ្ជូន..." : online ? "បញ្ជូនឥឡូវនេះ" : "រង់ចាំអ៊ីនធឺណិត..."}
            </PrimaryButton>
          )}
        </SheetModal>
      )}
    </>
  );
}
