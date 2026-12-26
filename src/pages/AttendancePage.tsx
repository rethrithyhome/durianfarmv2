import { BackButton } from "@/components/ui/BackButton";
import { useEffect, useMemo, useRef, useState } from "react";
import { downloadCSV } from "@/lib/csv";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Search, Copy, Save, Users, Lock, CloudOff, Download } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkers } from "@/hooks/useWorkers";
import { useWorkLogs, useSaveAttendanceDay, useSetWorkersAttendanceInfo } from "@/hooks/usePayroll";
import { useToast } from "@/components/ui/Toast";
import { SheetModal } from "@/components/ui/SheetModal";
import { inputCls, inputStyle, PrimaryButton } from "@/components/ui/primitives";
import { can } from "@/lib/permissions";
import { errorMessage } from "@/lib/errors";
import { fmtDate, todayISO, KH_MONTHS } from "@/lib/format";
import { NONE } from "@/lib/empty";
import { C, tint } from "@/lib/tokens";
import {
  NO_TEAM, QUICK_AMOUNTS, isDailyWorker, teamKey, teamLabel, cellKind, nextTap, cellText, shortRiel,
  addDaysISO, datesBetween, bookPeriod, dayTotals, buildBook,
} from "@/lib/attendance";
import type { Role, Worker, WorkLog } from "@/types/domain";

const ALL = "__all__";
const RED = C.red;
const draftKey = (date: string) => `attendance-draft:${date}`;
type Amounts = Record<string, number | null>; // null = cleared (nothing recorded)

const kindStyle = (k: ReturnType<typeof cellKind>) =>
  k === "full" ? { bg: tint(C.greenMid, 16), fg: C.greenMid }
  : k === "absent" ? { bg: tint(RED, 14), fg: RED }
  : k === "half" ? { bg: tint(C.gold, 22), fg: C.goldDeep }
  : k === "other" ? { bg: tint(C.gold, 22), fg: C.brown }
  : { bg: C.bgAlt, fg: C.inkSoft };

function TeamPicker({ teams, value, onChange }: { teams: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} style={inputStyle} aria-label="ក្រុម">
      <option value={ALL}>ក្រុមទាំងអស់</option>
      {teams.map((t) => <option key={t} value={t}>{teamLabel(t)}</option>)}
    </select>
  );
}

/* ------------------------------------------------------------------ */
/* Amount pad ("ផ្សេង")                                                */
/* ------------------------------------------------------------------ */
function AmountPad({ worker, value, onPick, onClose }: { worker: Worker; value: number | undefined; onPick: (v: number | null) => void; onClose: () => void }) {
  const [raw, setRaw] = useState(value != null ? String(value) : "");
  const def = worker.defaultDayAmount ?? 0;
  const quick = [...new Set([...(def ? [def, def / 2] : []), ...QUICK_AMOUNTS])].sort((a, b) => a - b);
  return (
    <SheetModal title={worker.name} onClose={onClose}>
      <div className="text-[0.6875rem] mb-2" style={{ color: C.inkSoft }}>ជ្រើសចំនួន ឬវាយលេខផ្ទាល់ (៛)</div>
      <div className="grid grid-cols-3 gap-2 mb-3">
        <button onClick={() => onPick(0)} className="rounded-xl py-3 text-sm font-bold" style={{ background: tint(RED, 14), color: RED }}>X ឈប់</button>
        {quick.map((q) => (
          <button key={q} onClick={() => onPick(q)} className="rounded-xl py-3 text-sm font-bold"
            style={{ background: q === def ? tint(C.greenMid, 16) : C.bgAlt, color: q === def ? C.greenMid : C.ink }}>
            {q === def ? "✓ " : ""}{q.toLocaleString("en-US")}
          </button>
        ))}
      </div>
      <div className="flex gap-2 mb-3">
        <input type="number" inputMode="numeric" min="0" step="500" autoFocus value={raw} onChange={(e) => setRaw(e.target.value)}
          placeholder="ចំនួនផ្សេង" className={inputCls + " text-lg font-bold text-right"} style={inputStyle} />
        <button onClick={() => raw !== "" && Number(raw) >= 0 && onPick(Math.round(Number(raw)))} disabled={raw === "" || !(Number(raw) >= 0)}
          className="shrink-0 rounded-xl px-5 text-sm font-bold disabled:opacity-50" style={{ background: "var(--grad-primary)", color: "#fff" }}>យក</button>
      </div>
      <button onClick={() => onPick(null)} className="w-full text-[0.6875rem] py-2" style={{ color: C.inkSoft }}>សម្អាត (មិនកត់ថ្ងៃនេះ)</button>
    </SheetModal>
  );
}

/* ------------------------------------------------------------------ */
/* Team + full-day pay editor (owner / manager)                        */
/* ------------------------------------------------------------------ */
function TeamEditor({ workers, teams, onClose }: { workers: Worker[]; teams: string[]; onClose: () => void }) {
  const toast = useToast();
  const save = useSetWorkersAttendanceInfo();
  const [filter, setFilter] = useState(ALL);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [team, setTeam] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");

  const list = workers.filter((w) => (filter === ALL || teamKey(w) === filter) && (!q || w.name.toLowerCase().includes(q.toLowerCase())));
  const allPicked = list.length > 0 && list.every((w) => picked.has(w.id));
  const toggleAll = () => setPicked((s) => { const n = new Set(s); list.forEach((w) => (allPicked ? n.delete(w.id) : n.add(w.id))); return n; });

  const apply = async () => {
    setError("");
    const patch: { team?: string | null; defaultDayAmount?: number | null } = {};
    if (team.trim()) patch.team = team.trim() === "-" ? null : team.trim();
    if (amount !== "") patch.defaultDayAmount = Number(amount) > 0 ? Math.round(Number(amount)) : null;
    if (!picked.size || !Object.keys(patch).length) { setError("ជ្រើសកម្មករ ហើយបំពេញក្រុម ឬឈ្នួលពេញថ្ងៃ"); return; }
    try {
      await save.mutateAsync({ ids: [...picked], patch });
      toast.success(`បានកែ ${picked.size} នាក់`);
      setPicked(new Set()); setTeam(""); setAmount("");
    } catch (e) { setError(errorMessage(e)); }
  };

  return (
    <SheetModal title="ក្រុម និងឈ្នួលពេញថ្ងៃ" onClose={onClose}>
      <div className="rounded-xl p-3 mb-3 space-y-2" style={{ background: C.bgAlt }}>
        <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>១. ជ្រើសកម្មករខាងក្រោម · ២. បំពេញអ្វីដែលចង់ប្តូរ · ៣. ចុច «កំណត់»</div>
        <input list="att-teams" value={team} onChange={(e) => setTeam(e.target.value)} placeholder="ក្រុម/ចំការ (ឧ. ក្រុម ក) · «-» = ដកចេញពីក្រុម" className={inputCls} style={{ ...inputStyle, background: C.card }} />
        <datalist id="att-teams">{teams.filter((t) => t !== NO_TEAM).map((t) => <option key={t} value={t} />)}</datalist>
        <div className="flex gap-1.5 flex-wrap">
          {[25000, 30000].map((a) => (
            <button key={a} onClick={() => setAmount(String(a))} className="rounded-lg px-3 py-1.5 text-[0.6875rem] font-semibold" style={{ background: amount === String(a) ? C.green : C.card, color: amount === String(a) ? C.onAccent : C.ink }}>✓ = {a.toLocaleString("en-US")}</button>
          ))}
          <input type="number" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="ឈ្នួលពេញថ្ងៃ ៛" className="flex-1 min-w-24 rounded-lg px-2.5 py-1.5 text-[0.6875rem] outline-none" style={{ background: C.card, border: `1px solid ${C.line}`, color: C.ink }} />
        </div>
        {error && <div className="text-[0.6875rem]" style={{ color: RED }}>{error}</div>}
        <PrimaryButton full onClick={apply} disabled={save.isPending}>{save.isPending ? "កំពុងរក្សាទុក..." : `កំណត់ឲ្យ ${picked.size} នាក់`}</PrimaryButton>
      </div>
      <div className="flex gap-2 mb-2">
        <div className="w-36 shrink-0"><TeamPicker teams={teams} value={filter} onChange={setFilter} /></div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ស្វែងរក..." className={inputCls} style={inputStyle} />
      </div>
      <button onClick={toggleAll} className="text-[0.6875rem] font-semibold mb-1.5" style={{ color: C.greenMid }}>{allPicked ? "ដកការជ្រើសទាំងអស់" : `ជ្រើសទាំងអស់ (${list.length})`}</button>
      <div className="space-y-1">
        {list.map((w) => (
          <label key={w.id} className="flex items-center gap-2.5 rounded-xl px-3 py-2" style={{ background: picked.has(w.id) ? tint(C.greenMid, 12) : C.bgAlt }}>
            <input type="checkbox" checked={picked.has(w.id)} onChange={() => setPicked((s) => { const n = new Set(s); if (n.has(w.id)) n.delete(w.id); else n.add(w.id); return n; })} className="w-4 h-4" />
            <span className="flex-1 text-xs font-semibold truncate" style={{ color: C.ink }}>{w.name}</span>
            <span className="text-[0.6875rem]" style={{ color: C.inkSoft }}>{teamLabel(teamKey(w))} · {w.defaultDayAmount ? w.defaultDayAmount.toLocaleString("en-US") : "—"}</span>
          </label>
        ))}
      </div>
    </SheetModal>
  );
}

/* ------------------------------------------------------------------ */
/* Today's sheet                                                       */
/* ------------------------------------------------------------------ */
function DaySheet({ role, workers, logs, date, setDate }: { role: Role; workers: Worker[]; logs: WorkLog[]; date: string; setDate: (d: string) => void }) {
  const toast = useToast();
  const saveDay = useSaveAttendanceDay();
  const canSave = can(role, "logWork");
  const canEditWorkers = can(role, "editWorker");
  const [team, setTeam] = useState(() => localStorage.getItem("attendance-team") ?? ALL);
  const [q, setQ] = useState("");
  const [pad, setPad] = useState<Worker | null>(null);
  const [editingTeams, setEditingTeams] = useState(false);
  const [error, setError] = useState("");

  // What is saved for this date, per worker.
  const savedLogs = useMemo(() => new Map(logs.filter((l) => l.date === date && l.dayAmount != null).map((l) => [l.workerId, l])), [logs, date]);

  // On the sheet: active daily workers who had started by then, plus anyone already recorded that day.
  const onSheet = useMemo(() => workers.filter((w) => savedLogs.has(w.id) || (w.status === "active" && (!w.startDate || w.startDate <= date))), [workers, savedLogs, date]);
  const teams = useMemo(() => [...new Set(onSheet.map(teamKey))].sort((a, b) => (a === NO_TEAM ? 1 : b === NO_TEAM ? -1 : a.localeCompare(b, "km"))), [onSheet]);

  // Edits not yet saved. Kept on the phone so closing the app loses nothing.
  // (The sheet is re-mounted per date, so this reads the right draft.)
  const [edits, setEdits] = useState<Amounts>(() => {
    try { return JSON.parse(localStorage.getItem(draftKey(date)) ?? "{}"); } catch { return {}; }
  });
  useEffect(() => {
    if (Object.keys(edits).length) localStorage.setItem(draftKey(date), JSON.stringify(edits));
    else localStorage.removeItem(draftKey(date));
  }, [edits, date]);
  useEffect(() => { localStorage.setItem("attendance-team", team); }, [team]);

  const dayIsNew = savedLogs.size === 0;
  /** The amount shown for a worker: an unsaved edit, else what's saved,
   * else (on a day nobody has recorded yet) a full day, ✓. */
  const amountOf = (w: Worker): number | undefined => {
    if (w.id in edits) return edits[w.id] ?? undefined;
    const s = savedLogs.get(w.id);
    if (s) return s.dayAmount ?? undefined;
    return dayIsNew && w.defaultDayAmount ? w.defaultDayAmount : undefined;
  };
  const isLocked = (w: Worker) => !!savedLogs.get(w.id)?.paymentId;
  const set = (w: Worker, v: number | null | undefined) => {
    if (isLocked(w)) return;
    setEdits((e) => ({ ...e, [w.id]: v ?? null }));
  };

  const visible = onSheet
    .filter((w) => team === ALL || teamKey(w) === team)
    .filter((w) => !q || w.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name, "km"));
  const inTeam = onSheet.filter((w) => team === ALL || teamKey(w) === team);
  const amounts = new Map(inTeam.map((w) => [w.id, amountOf(w)]));
  const totals = dayTotals(inTeam, amounts);

  // Rows that differ from the database — what "save" will send.
  const changed = onSheet.filter((w) => {
    if (isLocked(w)) return false;
    const a = amountOf(w);
    const s = savedLogs.get(w.id)?.dayAmount;
    return a != null && a !== s;
  });
  const cleared = onSheet.filter((w) => w.id in edits && edits[w.id] == null && savedLogs.has(w.id) && !isLocked(w));
  const noDefault = inTeam.filter((w) => !w.defaultDayAmount).length;

  const copyYesterday = () => {
    const y = addDaysISO(date, -1);
    const prev = new Map(logs.filter((l) => l.date === y && l.dayAmount != null).map((l) => [l.workerId, l.dayAmount!]));
    if (prev.size === 0) { toast.error(`ថ្ងៃ ${fmtDate(y)} មិនទាន់មានការកត់ទេ`); return; }
    const next: Amounts = { ...edits };
    for (const w of inTeam) if (!isLocked(w) && prev.has(w.id)) next[w.id] = prev.get(w.id)!;
    setEdits(next);
    toast.success(`បានចម្លង ${[...prev.keys()].filter((id) => inTeam.some((w) => w.id === id)).length} នាក់ពីម្សិលមិញ`);
  };

  const save = async () => {
    setError("");
    if (cleared.length) { setError("ការសម្អាតថ្ងៃដែលបានរក្សាទុករួច មិនទាន់គាំទ្រ — សូមដាក់ X ជំនួស"); return; }
    try {
      const r = await saveDay.mutateAsync({ date, entries: changed.map((w) => ({ workerId: w.id, amount: amountOf(w)! })) });
      setEdits({});
      if (r.queued) toast.success("បានរក្សាទុកក្នុងទូរស័ព្ទ — នឹង sync ពេលមានអ៊ីនធឺណិត");
      else toast.success(`បានរក្សាទុក ${changed.length} នាក់`);
    } catch (e) { setError(errorMessage(e)); }
  };

  const today = todayISO();
  return (
    <>
      {/* Date + team */}
      <div className="rounded-2xl p-3 mb-2 space-y-2 tablet:p-2 tablet:space-y-0 tablet:flex tablet:gap-2" style={{ background: C.card, border: `1px solid ${C.line}` }}>
        <div className="flex items-center gap-2 tablet:flex-1">
          <button aria-label="ថ្ងៃមុន" onClick={() => setDate(addDaysISO(date, -1))} className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center" style={{ background: C.bgAlt }}><ChevronLeft size={18} color={C.green} /></button>
          <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} className={inputCls + " text-center font-semibold"} style={inputStyle} />
          <button aria-label="ថ្ងៃក្រោយ" onClick={() => date < today && setDate(addDaysISO(date, 1))} disabled={date >= today} className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center disabled:opacity-40" style={{ background: C.bgAlt }}><ChevronRight size={18} color={C.green} /></button>
        </div>
        <div className="flex gap-2 tablet:flex-1">
          <div className="flex-1"><TeamPicker teams={teams} value={team} onChange={setTeam} /></div>
          {canEditWorkers && (
            <button onClick={() => setEditingTeams(true)} className="shrink-0 flex items-center gap-1 rounded-xl px-3 text-[0.6875rem] font-semibold" style={{ background: C.bgAlt, color: C.greenMid }}><Users size={14} /> ក្រុម/ឈ្នួល</button>
          )}
        </div>
      </div>

      {/* Sticky totals + search */}
      <div className="sticky z-20 -mx-4 px-4 pt-1 pb-2 mb-1 tablet:flex tablet:gap-2" style={{ top: "var(--att-sticky-top, 0px)", background: `color-mix(in srgb, ${C.bg} 92%, transparent)`, backdropFilter: "blur(8px)" }}>
        <div className="flex items-stretch rounded-2xl overflow-hidden mb-2 tablet:mb-0 tablet:flex-1" style={{ background: C.card, border: `1px solid ${C.line}` }}>
          <div className="flex-1 py-2 text-center"><div className="text-lg font-bold leading-none" style={{ color: C.greenMid }}>{totals.present}</div><div className="text-[0.6875rem] mt-1" style={{ color: C.inkSoft }}>មក</div></div>
          <div className="flex-1 py-2 text-center" style={{ borderLeft: `1px solid ${C.line}` }}><div className="text-lg font-bold leading-none" style={{ color: RED }}>{totals.absent}</div><div className="text-[0.6875rem] mt-1" style={{ color: C.inkSoft }}>ឈប់</div></div>
          <div className="flex-[1.8] py-2 text-center" style={{ borderLeft: `1px solid ${C.line}` }}><div className="text-lg font-bold leading-none" style={{ color: C.green }}>{shortRiel(totals.amount)}</div><div className="text-[0.6875rem] mt-1" style={{ color: C.inkSoft }}>លុយថ្ងៃនេះ{totals.empty ? ` · ${totals.empty} មិនទាន់កត់` : ""}</div></div>
        </div>
        <div className="flex gap-2 tablet:flex-1">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" color={C.inkSoft} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ស្វែងរកឈ្មោះ..." className={inputCls + " pl-8 tablet:h-full"} style={inputStyle} />
          </div>
          {canSave && (
            <button onClick={copyYesterday} className="shrink-0 flex items-center gap-1 rounded-xl px-3 text-[0.6875rem] font-semibold" style={{ background: C.card, border: `1px solid ${C.line}`, color: C.greenMid }}><Copy size={13} /> ចម្លងពីម្សិលមិញ</button>
          )}
        </div>
      </div>

      {noDefault > 0 && (
        <div className="rounded-xl px-3 py-2 mb-2 text-[0.6875rem]" style={{ background: tint(C.gold, 18), color: C.brown }}>
          {noDefault} នាក់មិនទាន់មានឈ្នួលពេញថ្ងៃ (✓) — {canEditWorkers ? "ចុច «ក្រុម/ឈ្នួល» ដើម្បីកំណត់" : "សូមឲ្យម្ចាស់ ឬអ្នកគ្រប់គ្រងកំណត់"}។ ពេលនេះវាយលេខដោយ «ផ្សេង»។
        </div>
      )}
      {!dayIsNew && Object.keys(edits).length === 0 && (
        <div className="text-[0.65625rem] mb-2 text-center" style={{ color: C.inkSoft }}>ថ្ងៃនេះបានកត់រួចហើយ — ចុចលើឈ្មោះដើម្បីកែ</div>
      )}

      {/* Rows */}
      <div className="space-y-1 tablet:space-y-0 tablet:grid tablet:max-xl:grid-cols-2 xl:grid-cols-3 tablet:gap-1.5">
        {visible.map((w) => {
          const a = amountOf(w);
          const k = cellKind(a, w.defaultDayAmount);
          const st = kindStyle(k);
          const locked = isLocked(w);
          const dirty = changed.includes(w);
          return (
            <div key={w.id} className="flex items-stretch rounded-2xl overflow-hidden" style={{ background: C.card, border: `1px solid ${dirty && !dayIsNew ? tint(C.gold, 70) : C.line}` }}>
              <button
                onClick={() => { if (!canSave || locked) return; if (!w.defaultDayAmount && a == null) { setPad(w); return; } set(w, nextTap(a, w.defaultDayAmount)); }}
                disabled={!canSave || locked}
                className="flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-1.5 text-left"
              >
                <span className="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center text-base font-black" style={{ background: st.bg, color: st.fg }}>
                  {locked ? <Lock size={15} /> : k === "full" ? "✓" : k === "absent" ? "X" : k === "half" ? "½" : k === "other" ? "#" : "–"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold truncate" style={{ color: C.ink }}>{w.name}</span>
                  <span className="block text-[0.6875rem] truncate" style={{ color: C.inkSoft }}>
                    {team === ALL && w.team ? `${w.team} · ` : ""}{w.defaultDayAmount ? `✓ ${w.defaultDayAmount.toLocaleString("en-US")}` : "មិនទាន់កំណត់ឈ្នួល"}{locked ? " · បើកប្រាក់រួច" : dirty && !dayIsNew ? " · បានកែ" : ""}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-bold tabular-nums" style={{ color: st.fg }}>{a == null ? "—" : a === 0 ? "0" : a.toLocaleString("en-US")}</span>
              </button>
              {canSave && !locked && (
                <button onClick={() => setPad(w)} className="shrink-0 px-3 text-[0.6875rem] font-semibold" style={{ borderLeft: `1px solid ${C.line}`, color: C.greenMid }}>ផ្សេង</button>
              )}
            </div>
          );
        })}
        {visible.length === 0 && <div className="text-center text-xs py-8 col-span-full" style={{ color: C.inkSoft }}>រកមិនឃើញកម្មករ</div>}
      </div>
      <div className="h-24" />

      {/* Save bar — sits above the bottom nav on phones */}
      {canSave && (
        <div className="fixed inset-x-0 z-30 px-4 bottom-[calc(5.4rem+env(safe-area-inset-bottom))] lg:bottom-4 lg:left-64 short:bottom-3 short:left-[calc(80px+env(safe-area-inset-left))] pointer-events-none">
          <div className="max-w-md mx-auto pointer-events-auto">
            {error && <div className="rounded-xl px-3 py-2 mb-2 text-[0.6875rem]" style={{ background: C.card, color: RED, border: `1px solid ${tint(RED, 30)}` }}>{error}</div>}
            <button onClick={save} disabled={saveDay.isPending || changed.length === 0}
              className="w-full flex items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-bold disabled:opacity-60"
              style={{ background: changed.length ? "var(--grad-primary)" : C.bgAlt, color: changed.length ? "#fff" : C.inkSoft, boxShadow: "var(--shadow-float)" }}>
              {!navigator.onLine && <CloudOff size={16} />}<Save size={17} />
              {saveDay.isPending ? "កំពុងរក្សាទុក..." : changed.length ? `រក្សាទុក (${changed.length} នាក់)` : "បានរក្សាទុកទាំងអស់"}
            </button>
          </div>
        </div>
      )}

      {pad && <AmountPad worker={pad} value={amountOf(pad)} onClose={() => setPad(null)} onPick={(v) => { set(pad, v); setPad(null); }} />}
      {editingTeams && <TeamEditor workers={onSheet} teams={teams} onClose={() => setEditingTeams(false)} />}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Book view                                                           */
/* ------------------------------------------------------------------ */
function BookView({ workers, logs, anchor }: { workers: Worker[]; logs: WorkLog[]; anchor: string }) {
  const [range, setRange] = useState(() => bookPeriod(anchor));
  const [team, setTeam] = useState(ALL);
  const dates = datesBetween(range.from, range.to);
  const inRange = logs.filter((l) => l.date >= range.from && l.date <= range.to);
  const recorded = new Set(inRange.map((l) => l.workerId));
  const shown = workers.filter((w) => recorded.has(w.id) || w.status === "active").filter((w) => team === ALL || teamKey(w) === team);
  const teams = [...new Set(workers.map(teamKey))].sort();
  const book = buildBook(shown, inRange, dates);

  const shiftPeriod = (dir: 1 | -1) => setRange(bookPeriod(dir === 1 ? addDaysISO(range.to, 1) : addDaysISO(range.from, -1)));
  const [y, m] = range.from.split("-").map(Number);
  const dd = (d: string) => d.slice(8);

  const csv = () => {
    const head = ["ក្រុម", "ឈ្មោះ", ...dates.map(dd), "ថ្ងៃ", "សរុប ៛"];
    const lines = [head];
    for (const g of book.groups) {
      for (const r of g.rows) lines.push([teamLabel(g.team), r.worker.name, ...r.cells.map((a) => cellText(a, r.worker.defaultDayAmount)), String(r.days), String(r.amount)]);
      lines.push([teamLabel(g.team), "សរុបក្រុម", ...g.perDay.map(String), String(g.days), String(g.amount)]);
    }
    lines.push(["", "សរុបធំ", ...book.perDay.map(String), String(book.days), String(book.amount)]);
    downloadCSV(`attendance-${range.from}_${range.to}.csv`, lines);
  };

  const cell = "px-1 py-1.5 text-center text-[0.6875rem] tabular-nums";
  return (
    <>
      <div className="rounded-2xl p-3 mb-3 space-y-2" style={{ background: C.card, border: `1px solid ${C.line}` }}>
        <div className="flex items-center gap-2">
          <button aria-label="មុន" onClick={() => shiftPeriod(-1)} className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center" style={{ background: C.bgAlt }}><ChevronLeft size={18} color={C.green} /></button>
          <div className="flex-1 text-center">
            <div className="text-sm font-bold" style={{ color: C.green }}>ថ្ងៃ {dd(range.from)}–{dd(range.to)} {KH_MONTHS[m - 1]} {y}</div>
            <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>{dates.length} ថ្ងៃ · {shown.length} នាក់</div>
          </div>
          <button aria-label="បន្ទាប់" onClick={() => shiftPeriod(1)} className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center" style={{ background: C.bgAlt }}><ChevronRight size={18} color={C.green} /></button>
        </div>
        <div className="flex gap-2 items-center">
          <input type="date" value={range.from} onChange={(e) => e.target.value && setRange({ from: e.target.value, to: e.target.value > range.to ? e.target.value : range.to })} className={inputCls + " text-xs"} style={inputStyle} aria-label="ពីថ្ងៃ" />
          <span className="text-xs" style={{ color: C.inkSoft }}>ដល់</span>
          <input type="date" value={range.to} onChange={(e) => e.target.value && setRange({ from: range.from < e.target.value ? range.from : e.target.value, to: e.target.value })} className={inputCls + " text-xs"} style={inputStyle} aria-label="ដល់ថ្ងៃ" />
        </div>
        <div className="flex gap-2">
          <div className="flex-1"><TeamPicker teams={teams} value={team} onChange={setTeam} /></div>
          <button onClick={csv} className="shrink-0 flex items-center gap-1 rounded-xl px-3 text-[0.6875rem] font-semibold" style={{ background: C.bgAlt, color: C.greenMid }}><Download size={13} /> CSV</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className="rounded-2xl p-3" style={{ background: C.card, border: `1px solid ${C.line}` }}><div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>ថ្ងៃធ្វើការសរុប</div><div className="text-lg font-bold" style={{ color: C.greenMid }}>{book.days}</div></div>
        <div className="rounded-2xl p-3" style={{ background: C.card, border: `1px solid ${C.line}` }}><div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>សរុបធំ</div><div className="text-lg font-bold" style={{ color: C.green }}>{shortRiel(book.amount)}</div></div>
      </div>

      <div className="rounded-2xl overflow-x-auto" style={{ background: C.card, border: `1px solid ${C.line}` }}>
        <table className="border-collapse min-w-full">
          <thead>
            <tr style={{ background: C.bgAlt }}>
              <th className="sticky left-0 z-10 px-2 py-2 text-left text-[0.6875rem] font-semibold min-w-28" style={{ background: C.bgAlt, color: C.ink }}>ឈ្មោះ</th>
              {dates.map((d) => <th key={d} className={cell + " font-semibold min-w-8"} style={{ color: C.inkSoft }}>{dd(d)}</th>)}
              <th className={cell + " font-semibold"} style={{ color: C.ink }}>ថ្ងៃ</th>
              <th className={cell + " font-semibold pr-2 sticky right-0"} style={{ color: C.ink, background: C.bgAlt }}>សរុប</th>
            </tr>
          </thead>
          <tbody>
            {book.groups.map((g) => (
              <BookGroupRows key={g.team} g={g} cell={cell} />
            ))}
            <tr style={{ background: tint(C.green, 12) }}>
              <td className="sticky left-0 z-10 px-2 py-2 text-[0.6875rem] font-bold" style={{ background: tint(C.green, 12), color: C.green }}>សរុបធំ</td>
              {book.perDay.map((v, i) => <td key={i} className={cell + " text-[0.6875rem] font-semibold"} style={{ color: C.green }}>{v ? Math.round(v / 1000) + "k" : ""}</td>)}
              <td className={cell + " font-bold"} style={{ color: C.green }}>{book.days}</td>
              <td className={cell + " font-bold pr-2 whitespace-nowrap sticky right-0"} style={{ color: C.green, background: tint(C.green, 12) }}>{shortRiel(book.amount)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="text-[0.6875rem] mt-2" style={{ color: C.inkSoft }}>✓ = ឈ្នួលពេញថ្ងៃ · X = ឈប់ · លេខ = លុយថ្ងៃនោះ (k = ពាន់) · ទទេ = មិនទាន់កត់</div>
    </>
  );
}

function BookGroupRows({ g, cell }: { g: ReturnType<typeof buildBook>["groups"][number]; cell: string }) {
  return (
    <>
      <tr><td colSpan={999} className="px-2 pt-2.5 pb-1 text-[0.6875rem] font-bold" style={{ color: C.greenMid, borderTop: `1px solid ${C.line}` }}>{teamLabel(g.team)} · {g.rows.length} នាក់</td></tr>
      {g.rows.map((r) => (
        <tr key={r.worker.id} style={{ borderTop: `1px solid ${C.line}` }}>
          <td className="sticky left-0 z-10 px-2 py-1.5 text-[0.6875rem] font-medium max-w-32 truncate" style={{ background: C.card, color: C.ink }}>{r.worker.name}</td>
          {r.cells.map((a, i) => {
            const k = cellKind(a, r.worker.defaultDayAmount);
            const st = kindStyle(k);
            return <td key={i} className={cell + " font-bold"} style={{ color: st.fg, background: k === "none" ? "transparent" : st.bg }}>{cellText(a, r.worker.defaultDayAmount)}</td>;
          })}
          <td className={cell + " font-semibold"} style={{ color: C.ink }}>{r.days}</td>
          <td className={cell + " font-semibold pr-2 whitespace-nowrap sticky right-0"} style={{ color: C.ink, background: C.card, boxShadow: `-1px 0 0 ${C.line}` }}>{r.amount.toLocaleString("en-US")}</td>
        </tr>
      ))}
      <tr style={{ background: C.bgAlt }}>
        <td className="sticky left-0 z-10 px-2 py-1.5 text-[0.6875rem] font-bold" style={{ background: C.bgAlt, color: C.ink }}>សរុបក្រុម</td>
        {g.perDay.map((v, i) => <td key={i} className={cell + " text-[0.6875rem]"} style={{ color: C.inkSoft }}>{v ? Math.round(v / 1000) + "k" : ""}</td>)}
        <td className={cell + " font-bold"} style={{ color: C.ink }}>{g.days}</td>
        <td className={cell + " font-bold pr-2 whitespace-nowrap sticky right-0"} style={{ color: C.ink, background: C.bgAlt }}>{g.amount.toLocaleString("en-US")}</td>
      </tr>
    </>
  );
}

/* ------------------------------------------------------------------ */
export function AttendancePage({ role }: { role: Role }) {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "book" ? "book" : "day";
  const date = params.get("date") ?? todayISO();
  const setDate = (d: string) => setParams((p) => { p.set("date", d); return p; }, { replace: true });
  const setTab = (t: "day" | "book") => setParams((p) => { p.set("tab", t); return p; }, { replace: true });

  const { profile } = useAuth();
  const enabled = !!profile?.farmId;
  const workersQ = useWorkers(enabled);
  const logsQ = useWorkLogs(enabled);
  const workers = useMemo(() => (workersQ.data ?? NONE).filter(isDailyWorker), [workersQ.data]);
  const logs = logsQ.data ?? NONE;

  // Keep the totals bar just under the app's own sticky header (phones).
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const header = document.querySelector<HTMLElement>("[data-app-header]");
    const setTop = () => rootRef.current?.style.setProperty("--att-sticky-top", `${header && getComputedStyle(header).position === "sticky" && getComputedStyle(header).display !== "none" ? header.offsetHeight : 0}px`);
    setTop();
    window.addEventListener("resize", setTop);
    return () => window.removeEventListener("resize", setTop);
  }, []);

  return (
    <div ref={rootRef} className="pt-1 pb-4">
      <div className="tablet:flex tablet:items-center tablet:gap-3 mb-2">
      <BackButton />
      <div className="flex-1 flex rounded-xl p-1" style={{ background: C.bgAlt }}>
        {([["day", "កត់វត្តមានប្រចាំថ្ងៃ"], ["book", "សៀវភៅវត្តមាន"]] as const).map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} className="flex-1 rounded-lg min-h-11 text-xs font-semibold" style={{ background: tab === k ? C.card : "transparent", color: tab === k ? C.green : C.inkSoft }}>{label}</button>
        ))}
      </div>
      </div>
      {workersQ.isPending || logsQ.isPending ? (
        <div className="text-center text-xs py-10" style={{ color: C.inkSoft }}>កំពុងផ្ទុក...</div>
      ) : workers.length === 0 ? (
        <div className="text-center text-xs py-10" style={{ color: C.inkSoft }}>មិនទាន់មានកម្មករឈ្នួលប្រចាំថ្ងៃទេ</div>
      ) : tab === "day" ? (
        <DaySheet key={date} role={role} workers={workers} logs={logs} date={date} setDate={setDate} />
      ) : (
        <BookView workers={workers} logs={logs} anchor={date} />
      )}
    </div>
  );
}
