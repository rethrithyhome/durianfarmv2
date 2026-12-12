import { supabase, DEFAULT_FARM_ID } from "@/lib/supabaseClient";
import { must, withClientId } from "./_shared";
import type { Currency, DailyRateMode, Gender, Status, WageType, Worker } from "@/types/domain";

interface WorkerRow {
  id: string; name: string; phone: string | null; position: string | null; specialty: string | null;
  plot: string | null; status: Status; photo_url: string | null; notes: string | null;
  wage_type: WageType; wage_rate: number; wage_currency: Currency; start_date: string | null;
  gender: Gender | null; birth_date: string | null; id_doc_url: string | null; id_doc_name: string | null;
  daily_rate_mode: DailyRateMode | null;
  team: string | null; default_day_amount: number | null;
}
const fromRow = (r: WorkerRow): Worker => ({
  id: r.id, name: r.name, phone: r.phone, position: r.position, specialty: r.specialty,
  plot: r.plot, status: r.status, photo: r.photo_url, notes: r.notes,
  wageType: r.wage_type ?? "hourly", wageRate: Number(r.wage_rate ?? 0), wageCurrency: r.wage_currency ?? "KHR",
  startDate: r.start_date,
  gender: r.gender, birthDate: r.birth_date, idDocUrl: r.id_doc_url, idDocName: r.id_doc_name,
  dailyRateMode: r.daily_rate_mode ?? "hourly",
  team: r.team ?? null, defaultDayAmount: r.default_day_amount == null ? null : Number(r.default_day_amount),
});
const toRow = (w: Partial<Worker>, farmId: string) => ({
  farm_id: farmId, name: w.name, phone: w.phone || null, position: w.position || null,
  specialty: w.specialty || null, plot: w.plot || null, status: w.status, photo_url: w.photo || null, notes: w.notes || null,
  wage_type: w.wageType ?? "hourly", wage_rate: w.wageRate ?? 0, wage_currency: w.wageCurrency ?? "KHR",
  start_date: w.startDate || null,
  gender: w.gender || null, birth_date: w.birthDate || null,
  id_doc_url: w.idDocUrl || null, id_doc_name: w.idDocName || null,
  daily_rate_mode: w.dailyRateMode ?? "hourly",
  team: w.team?.trim() || null, default_day_amount: w.defaultDayAmount ?? null,
});

export async function listWorkers(farmId: string = DEFAULT_FARM_ID): Promise<Worker[]> {
  const rows = must(await supabase.from("workers").select("*").eq("farm_id", farmId).order("created_at", { ascending: false }));
  if ((rows as WorkerRow[]).length > 0) return (rows as WorkerRow[]).map(fromRow);
  // Team leads / skilled workers can't read the workers table (it holds
  // wages and ID documents); they get a basic list — names and plots,
  // no wage/phone/ID — so they can log their crew's hours.
  const crew = await supabase.rpc("crew_workers");
  if (crew.error || !crew.data) return [];
  return (crew.data as Partial<WorkerRow>[]).map((r) => fromRow({
    phone: null, notes: null, wage_rate: 0, wage_currency: "KHR", start_date: null, gender: null,
    birth_date: null, id_doc_url: null, id_doc_name: null, team: null, default_day_amount: null, ...r,
  } as WorkerRow));
}
export async function createWorker(w: Partial<Worker>, farmId: string = DEFAULT_FARM_ID): Promise<Worker> {
  return fromRow(must(await supabase.from("workers").insert(withClientId(toRow(w, farmId), w.id)).select().single<WorkerRow>()));
}
export async function updateWorker(w: Worker, farmId: string = DEFAULT_FARM_ID): Promise<Worker> {
  return fromRow(must(await supabase.from("workers").update(toRow(w, farmId)).eq("id", w.id).select().single<WorkerRow>()));
}
/** Sets the team and/or full-day pay of several workers at once. */
export async function setWorkersAttendanceInfo(ids: string[], patch: { team?: string | null; defaultDayAmount?: number | null }): Promise<void> {
  const row: Record<string, unknown> = {};
  if (patch.team !== undefined) row.team = patch.team?.trim() || null;
  if (patch.defaultDayAmount !== undefined) row.default_day_amount = patch.defaultDayAmount;
  if (ids.length === 0 || Object.keys(row).length === 0) return;
  must(await supabase.from("workers").update(row).in("id", ids));
}
export async function deleteWorker(id: string): Promise<void> {
  must(await supabase.from("workers").delete().eq("id", id));
}
