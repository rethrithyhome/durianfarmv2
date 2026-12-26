import { NONE } from "@/lib/empty";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Plus, Users, FileText, ChevronRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkers, useCreateWorker, useUpdateWorker, useDeleteWorker } from "@/hooks/useWorkers";
import { can } from "@/lib/permissions";
import { C, R, tint } from "@/lib/tokens";
import { useIsDesktop, useIsWide } from "@/hooks/useIsDesktop";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Badge, EmptyState, FilterChip } from "@/components/ui/primitives";
import { SkeletonList } from "@/components/ui/Skeleton";
import { SortMenu, type SortValue } from "@/components/ui/SortMenu";
import { fmtDate } from "@/lib/format";
import { GENDER_LABELS, genderColor } from "@/lib/constants";
import { fmtCurrency, toKhr } from "@/lib/currency";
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

const MONTHLY = "បុគ្គលិកប្រាក់ខែ";
const NO_TEAM_LABEL = "ប្រាក់ថ្ងៃ — មិនទាន់មានក្រុម";
const groupOf = (w: Worker) => (w.wageType === "monthly" ? MONTHLY : w.team || NO_TEAM_LABEL);
const meta = (w: Worker) => [w.position, w.plot, w.specialty].filter(Boolean).join(" · ");

function Avatar({ w }: { w: Worker }) {
  return (
    <span className="w-9 h-9 rounded-full overflow-hidden flex items-center justify-center shrink-0 text-xs font-bold" style={{ background: tint(genderColor(w.gender), 14), color: genderColor(w.gender) }}>
      {w.photo ? <img src={w.photo} className="w-full h-full object-cover" alt="" loading="lazy" decoding="async" /> : w.name.trim().charAt(0)}
    </span>
  );
}

export function WorkersPage({ role, farm }: { role: Role; farm: FarmSettings }) {
  const confirm = useConfirm();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const enabled = !!profile?.farmId;
  const workersQ = useWorkers(enabled);
  const createM = useCreateWorker();
  const updateM = useUpdateWorker();
  const deleteM = useDeleteWorker();

  const wide = useIsWide();
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [wageFilter, setWageFilter] = useState<WageType | "all">("all");
  const [sort, setSort] = useState<SortValue<SortKey>>({ key: "name", dir: "asc" });
  const [modal, setModal] = useState<{ mode: "add" | "edit"; worker?: Worker } | null>(null);
  const [detailWorker, setDetailWorker] = useState<Worker | null>(null);

  // On a wide screen the record opens beside the table.
  const desktop = useIsDesktop();
  const docked = desktop && !!detailWorker;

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

  // By name, the list is split into monthly staff and daily teams; other
  // sort orders run through everyone.
  const grouped = sort.key === "name";
  const groups = useMemo(() => {
    if (sort.key !== "name") return [{ key: "all", list: filtered }];
    const map = new Map<string, Worker[]>();
    for (const w of filtered) map.set(groupOf(w), [...(map.get(groupOf(w)) ?? []), w]);
    const rank = (k: string) => (k === MONTHLY ? 0 : k === NO_TEAM_LABEL ? 2 : 1);
    return [...map].map(([key, list]) => ({ key, list })).sort((a, b) => rank(a.key) - rank(b.key) || a.key.localeCompare(b.key, "km"));
  }, [filtered, sort.key]);

  return (
    <div className={`pt-1 pb-4 ${docked ? "beside-panel" : ""}`}>
      <div className="flex items-center gap-2 mb-3">
        <div className="flex-1 min-w-0 flex items-center gap-2 rounded-xl px-3 min-h-11" style={{ background: C.card, border: `1px solid ${C.line}` }}>
          <Search size={15} color={C.inkSoft} />
          <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="ស្វែងរកកម្មករ" placeholder="ស្វែងរកកម្មករ..." className="flex-1 min-w-0 bg-transparent text-xs outline-none" style={{ color: C.ink }} />
        </div>
        {can(role, "addWorker") && <button onClick={() => setModal({ mode: "add" })} className="min-h-11 rounded-xl px-3 flex items-center justify-center gap-1 shrink-0 text-xs font-bold" style={{ background: "var(--grad-primary)", color: "#fff" }}><Plus size={16} strokeWidth={2.5} /> កម្មករថ្មី</button>}
      </div>

      <div className="flex items-center gap-2 mb-3">
        <div className="flex gap-1.5 overflow-x-auto flex-1 pb-0.5">
        <FilterChip active={wageFilter === "all"} onClick={() => setWageFilter("all")} label={`ទាំងអស់ (${workers.length})`} />
        <FilterChip active={wageFilter === "monthly"} onClick={() => setWageFilter("monthly")} label={`ប្រាក់ខែ (${monthlyCount})`} color={C.greenMid} />
        <FilterChip active={wageFilter === "hourly"} onClick={() => setWageFilter("hourly")} label={`ប្រាក់ថ្ងៃ (${hourlyCount})`} color={C.blue} />
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 mb-3">
        <SortMenu value={sort} options={SORT_OPTIONS} onChange={setSort} />
        {can(role, "viewReports") && (
          <button onClick={() => navigate("/worker-report", { state: { workers: filtered } })} className="min-h-10 flex items-center gap-1.5 rounded-xl px-3 text-[0.6875rem] font-semibold" style={{ background: C.card, border: `1px solid ${C.line}`, color: C.green }}>
            <FileText size={14} /> ព្រីន / CSV ({filtered.length})
          </button>
        )}
      </div>

      {workersQ.isPending ? (
        <SkeletonList count={5} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Users} title="មិនទាន់មានកម្មករ" hint="បន្ថែមកម្មករដំបូងរបស់អ្នក" />
      ) : (
        wide ? (
          <DataTable rows={groups.flatMap((g) => g.list)} group={grouped ? groupOf : undefined} onOpen={setDetailWorker} activeId={docked ? detailWorker?.id : undefined} columns={([
            { key: "name", label: "ឈ្មោះ", cell: (w) => <span className="flex items-center gap-3 font-semibold"><Avatar w={w} /> {w.name}</span> },
            { key: "gender", label: "ភេទ", cell: (w) => (w.gender ? GENDER_LABELS[w.gender] : "—") },
            { key: "pos", label: "តួនាទី", cell: (w) => [w.position, w.specialty].filter(Boolean).join(" · ") || "—" },
            { key: "plot", label: "ចម្រៀក", cell: (w) => w.plot || "—" },
            { key: "phone", label: "ទូរស័ព្ទ", className: "whitespace-nowrap", cell: (w) => w.phone || "—" },
            { key: "start", label: "ចូលធ្វើការ", className: "whitespace-nowrap", cell: (w) => (w.startDate ? fmtDate(w.startDate) : "—") },
            ...(can(role, "logWork") || can(role, "setWage") ? [{ key: "day", label: "ឈ្នួលពេញថ្ងៃ", right: true, className: "whitespace-nowrap tabular-nums", cell: (w: Worker) => (w.wageType === "monthly" ? "—" : w.defaultDayAmount ? fmtCurrency(w.defaultDayAmount, "KHR") : <span style={{ color: C.goldDeep }}>មិនទាន់កំណត់</span>) }] : []),
            { key: "wage", label: "ប្រភេទ", className: "whitespace-nowrap", cell: (w) => <span className="inline-flex items-center gap-1.5">{w.wageType === "monthly" ? "ប្រាក់ខែ" : "ប្រាក់ថ្ងៃ"}{w.status === "inactive" && <Badge label="ឈប់" color={C.red} />}</span> },
          ] as Column<Worker>[]).filter((c) => {
            // A column nobody has filled in is only noise; beside the open panel there's room for the essentials.
            const has = { pos: (w: Worker) => w.position || w.specialty, plot: (w: Worker) => w.plot, phone: (w: Worker) => w.phone, start: (w: Worker) => w.startDate }[c.key];
            return !has || (!docked && filtered.some(has));
          })} />
        ) :
        <div className="space-y-3">
          {groups.map((g) => {
            const shut = grouped && !q && closed.has(g.key);
            return (
              <section key={g.key} className="overflow-hidden" style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: R.lg }}>
                {grouped && (
                  <button onClick={() => setClosed((s) => { const n = new Set(s); if (!n.delete(g.key)) n.add(g.key); return n; })} aria-expanded={!shut} className="w-full min-h-11 flex items-center gap-2 px-4 text-xs font-bold text-left" style={{ background: C.bgAlt, color: C.greenMid }}>
                    <span className="flex-1">{g.key}</span>
                    <span className="font-medium" style={{ color: C.inkSoft }}>{g.list.length} នាក់</span>
                    <ChevronRight size={15} color={C.inkSoft} className={`transition-transform ${shut ? "" : "rotate-90"}`} />
                  </button>
                )}
                {!shut && g.list.map((w, i) => (
                  <button key={w.id} onClick={() => setDetailWorker(w)} className="w-full min-h-13 flex items-center gap-3 px-4 py-1.5 text-left" style={{ borderTop: i || grouped ? `1px solid ${tint(C.line, 70)}` : undefined }}>
                    <Avatar w={w} />
                    <span className="flex-1 min-w-0">
                      <span className="block text-[0.8125rem] font-semibold break-words" style={{ color: C.ink }}>{w.name}</span>
                      {meta(w) && <span className="block text-[0.6875rem] truncate" style={{ color: C.inkSoft }}>{meta(w)}</span>}
                    </span>
                    {w.status === "inactive" && <Badge label="ឈប់" color={C.red} />}
                    {!grouped && <span className="text-[0.6875rem] shrink-0" style={{ color: C.inkSoft }}>{w.wageType === "monthly" ? "ប្រាក់ខែ" : "ប្រាក់ថ្ងៃ"}</span>}
                    <ChevronRight size={16} color={C.inkSoft} className="shrink-0" />
                  </button>
                ))}
              </section>
            );
          })}
        </div>
      )}

      {detailWorker && (
        <WorkerDetailSheet
          side={docked}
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
