import { NONE } from "@/lib/empty";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Plus, Pencil, Trash2, Users, User, Wallet, Clock, FileText, Phone } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkers, useCreateWorker, useUpdateWorker, useDeleteWorker } from "@/hooks/useWorkers";
import { can } from "@/lib/permissions";
import { C } from "@/lib/tokens";
import { Badge, EmptyState, FilterChip, StatCard } from "@/components/ui/primitives";
import { SkeletonList } from "@/components/ui/Skeleton";
import { SortMenu, type SortValue } from "@/components/ui/SortMenu";
import { fmtDate } from "@/lib/format";
import { GENDER_LABELS, genderColor } from "@/lib/constants";
import { toKhr } from "@/lib/currency";
import { WorkerForm } from "@/components/workers/WorkerForm";
import { WorkerDetailSheet } from "@/components/workers/WorkerDetailSheet";
import type { FarmSettings, Role, WageType, Worker } from "@/types/domain";
import { useConfirm } from "@/components/ui/ConfirmDialog";

type SortKey = "name" | "plot" | "position" | "wage" | "startDate" | "gender" | "status";
const SORT_OPTIONS: { key: SortKey; label: string; defaultDir?: "asc" | "desc" }[] = [
  { key: "name", label: "ឈ្មោះ", defaultDir: "asc" },
  { key: "plot", label: "ចម្រៀក", defaultDir: "asc" },
  { key: "position", label: "តួនាទី", defaultDir: "asc" },
  { key: "wage", label: "ប្រាក់ឈ្នួល", defaultDir: "desc" },
  { key: "startDate", label: "ថ្ងៃចូលធ្វើការ", defaultDir: "desc" },
  { key: "gender", label: "ភេទ", defaultDir: "asc" },
  { key: "status", label: "ស្ថានភាព", defaultDir: "asc" },
];
const genderRank = (g?: string | null) => (g === "male" ? 0 : g === "female" ? 1 : g === "other" ? 2 : 3);

export function WorkersPage({ role, farm }: { role: Role; farm: FarmSettings }) {
  const confirm = useConfirm();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const enabled = !!profile?.farmId;
  const workersQ = useWorkers(enabled);
  const createM = useCreateWorker();
  const updateM = useUpdateWorker();
  const deleteM = useDeleteWorker();

  const [q, setQ] = useState("");
  const [wageFilter, setWageFilter] = useState<WageType | "all">("all");
  const [sort, setSort] = useState<SortValue<SortKey>>({ key: "name", dir: "asc" });
  const [modal, setModal] = useState<{ mode: "add" | "edit"; worker?: Worker } | null>(null);
  const [detailWorker, setDetailWorker] = useState<Worker | null>(null);

  const workers = workersQ.data ?? NONE;
  const monthlyCount = workers.filter((w) => w.wageType === "monthly").length;
  const hourlyCount = workers.filter((w) => w.wageType === "hourly").length;

  const filtered = useMemo(() => {
    const list = workers.filter((w) => {
      const matchQ = !q || w.name.toLowerCase().includes(q.toLowerCase()) || (w.position ?? "").toLowerCase().includes(q.toLowerCase()) || (w.phone ?? "").includes(q);
      const matchWage = wageFilter === "all" || w.wageType === wageFilter;
      return matchQ && matchWage;
    });
    const sorted = [...list];
    const dirMul = sort.dir === "asc" ? 1 : -1;
    switch (sort.key) {
      case "name": sorted.sort((a, b) => a.name.localeCompare(b.name, "km") * dirMul); break;
      case "plot": sorted.sort((a, b) => (a.plot ?? "").localeCompare(b.plot ?? "", "km") * dirMul); break;
      case "position": sorted.sort((a, b) => (a.position ?? "").localeCompare(b.position ?? "", "km") * dirMul); break;
      case "wage": sorted.sort((a, b) => (toKhr(a.wageRate, a.wageCurrency, farm.exchangeRate) - toKhr(b.wageRate, b.wageCurrency, farm.exchangeRate)) * dirMul); break;
      case "startDate": sorted.sort((a, b) => {
        // workers with no recorded start date always sink to the bottom,
        // regardless of sort direction — there's nothing meaningful to compare
        if (!a.startDate && !b.startDate) return 0;
        if (!a.startDate) return 1;
        if (!b.startDate) return -1;
        return a.startDate.localeCompare(b.startDate) * dirMul;
      }); break;
      case "gender": sorted.sort((a, b) => (genderRank(a.gender) - genderRank(b.gender)) * dirMul); break;
      case "status": sorted.sort((a, b) => (Number(a.status === "inactive") - Number(b.status === "inactive")) * dirMul); break;
    }
    return sorted;
  }, [workers, q, wageFilter, sort, farm.exchangeRate]);

  return (
    <div className="pt-1 pb-4">
      {can(role, "viewReports") && (
        <button onClick={() => navigate("/worker-report", { state: { workers: filtered } })} className="w-full flex items-center justify-center gap-2 rounded-2xl py-2.5 mb-3 text-xs font-semibold" style={{ background: C.card, border: `1px solid ${C.line}`, color: C.green }}>
          <FileText size={15} /> តារាងកម្មករ (ព្រីន/CSV) — {filtered.length} នាក់តាមការច្រោះបច្ចុប្បន្ន
        </button>
      )}

      <div className="flex items-center gap-2 mb-3">
        <div className="flex-1 min-w-0 flex items-center gap-2 rounded-xl px-3 py-2" style={{ background: C.card, border: `1px solid ${C.line}` }}>
          <Search size={15} color={C.inkSoft} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ស្វែងរកកម្មករ..." className="flex-1 min-w-0 bg-transparent text-xs outline-none" style={{ color: C.ink }} />
        </div>
        {can(role, "addWorker") && <button onClick={() => setModal({ mode: "add" })} className="h-9 rounded-xl px-3 flex items-center justify-center gap-1 shrink-0 text-xs font-bold" style={{ background: C.green, color: C.onAccent }}><Plus size={16} strokeWidth={2.5} /> កម្មករថ្មី</button>}
      </div>

      <div className="grid grid-cols-3 gap-3 mb-3">
        <StatCard icon={Users} label="កម្មករសរុប" value={workers.length} />
        <StatCard icon={Wallet} label="ប្រាក់ខែ" value={monthlyCount} accent={C.greenMid} />
        <StatCard icon={Clock} label="ប្រាក់ថ្ងៃ" value={hourlyCount} accent={C.blue} />
      </div>

      <div className="flex items-center gap-2 mb-3">
        <div className="flex gap-1.5 overflow-x-auto flex-1 pb-0.5">
        <FilterChip active={wageFilter === "all"} onClick={() => setWageFilter("all")} label={`ទាំងអស់ (${workers.length})`} />
        <FilterChip active={wageFilter === "monthly"} onClick={() => setWageFilter("monthly")} label={`ប្រាក់ខែ (${monthlyCount})`} color={C.greenMid} />
        <FilterChip active={wageFilter === "hourly"} onClick={() => setWageFilter("hourly")} label={`ប្រាក់ថ្ងៃ (${hourlyCount})`} color={C.blue} />
        </div>
        <SortMenu value={sort} options={SORT_OPTIONS} onChange={setSort} />
      </div>

      {workersQ.isPending ? (
        <SkeletonList count={5} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Users} title="មិនទាន់មានកម្មករ" hint="បន្ថែមកម្មករដំបូងរបស់អ្នក" />
      ) : (
        <div className="space-y-2">
          {filtered.map((w) => (
            <button key={w.id} onClick={() => setDetailWorker(w)} className="w-full flex items-center gap-3 rounded-2xl p-3 text-left" style={{ background: C.card, border: `1px solid ${C.line}` }}>
              <div className="w-11 h-11 rounded-full overflow-hidden flex items-center justify-center shrink-0" style={{ background: C.bgAlt }}>
                {w.photo ? <img src={w.photo} className="w-full h-full object-cover" alt="" loading="lazy" decoding="async" /> : <User size={18} color={C.greenMid} />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold flex flex-wrap items-center gap-x-1.5 gap-y-0.5" style={{ color: C.ink }}>
                  <span className="break-words min-w-0">{w.name}</span>
                  {w.gender && <Badge label={GENDER_LABELS[w.gender]} color={genderColor(w.gender)} />}
                  {w.idDocUrl && <FileText size={12} color={C.inkSoft} />}
                </div>
                {(w.position || w.plot || w.specialty) && <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>{[w.position, w.plot, w.specialty].filter(Boolean).join(" · ")}</div>}
                {w.startDate && <div className="text-[0.65625rem]" style={{ color: C.inkSoft }}>ចូលធ្វើការ {fmtDate(w.startDate)}</div>}
                {w.phone && (
                  <div className="text-[0.65625rem] mt-0.5 flex items-center gap-1" style={{ color: C.greenMid }}>
                    <Phone size={10} /> {w.phone}
                  </div>
                )}
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <Badge label={w.wageType === "monthly" ? "ប្រាក់ខែ" : "ប្រាក់ថ្ងៃ"} color={w.wageType === "monthly" ? C.greenMid : C.blue} />
                {w.status === "inactive" && <Badge label="ឈប់ធ្វើការ" color={C.red} />}
              </div>
              {can(role, "editWorker") && (
                <div className="flex items-center gap-2 shrink-0">
                  <span onClick={(e) => { e.stopPropagation(); setModal({ mode: "edit", worker: w }); }}><Pencil size={14} color={C.inkSoft} /></span>
                  {can(role, "deleteWorker") && <span onClick={async (e) => { e.stopPropagation(); if (await confirm({ title: "លុបកម្មករ?", message: `លុប "${w.name}" ចេញពីប្រព័ន្ធ? កំណត់ត្រាម៉ោងធ្វើការ និងការបើកប្រាក់របស់គាត់នឹងត្រូវលុបផងដែរ។`, confirmLabel: "លុប", danger: true })) deleteM.mutate(w.id); }}><Trash2 size={14} color={C.red} /></span>}
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {detailWorker && (
        <WorkerDetailSheet
          worker={detailWorker}
          role={role}
          onClose={() => setDetailWorker(null)}
          onEdit={() => { setModal({ mode: "edit", worker: detailWorker }); setDetailWorker(null); }}
          onDelete={async () => {
            if (await confirm({ title: "លុបកម្មករ?", message: `លុប "${detailWorker.name}" ចេញពីប្រព័ន្ធ? កំណត់ត្រាម៉ោងធ្វើការ និងការបើកប្រាក់របស់គាត់នឹងត្រូវលុបផងដែរ។`, confirmLabel: "លុប", danger: true })) {
              deleteM.mutate(detailWorker.id);
              setDetailWorker(null);
            }
          }}
        />
      )}

      {modal && (
        <WorkerForm
          initial={modal.worker}
          allowedPlots={null}
          exchangeRate={farm.exchangeRate}
          canSetWage={can(role, "setWage")}
          onClose={() => setModal(null)}
          onSubmit={async (w) => { if (modal.mode === "add") await createM.mutateAsync(w); else await updateM.mutateAsync(w as Worker); }}
        />
      )}
    </div>
  );
}
