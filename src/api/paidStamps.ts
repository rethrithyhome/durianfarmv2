import { supabase } from "@/lib/supabaseClient";
import { must } from "./_shared";

/* Stamped ("ទូទាត់រួច / PAID") receipts kept in the app. Photos live in the
 * private "paid-stamps" bucket at <farm_id>/<batch id>/<nn>.jpg. */

const BUCKET = "paid-stamps";

export interface PaidStamp {
  id: string;
  stampDate: string;
  vendorId: string | null;
  vendorName: string | null;
  invoiceNo: string | null;
  note: string | null;
  photos: string[];
  /** The expense behind each photo (same order); null = added by hand. */
  expenseIds: (string | null)[];
  createdBy: string | null;
  createdAt: string;
}
interface Row {
  id: string; stamp_date: string; vendor_id: string | null; vendor_name: string | null;
  invoice_no: string | null; note: string | null; photos: string[] | null; expense_ids?: (string | null)[] | null;
  created_by: string | null; created_at: string;
}
const fromRow = (r: Row): PaidStamp => ({
  id: r.id, stampDate: r.stamp_date, vendorId: r.vendor_id, vendorName: r.vendor_name,
  invoiceNo: r.invoice_no, note: r.note, photos: r.photos ?? [], expenseIds: r.expense_ids ?? [], createdBy: r.created_by, createdAt: r.created_at,
});

export interface NewPaidStamp {
  id: string;            // made on the phone, so a retried save can't duplicate
  farmId: string;
  stampDate: string;
  vendorId: string | null;
  vendorName: string | null;
  invoiceNo?: string | null;
  note?: string | null;
  expenseIds?: (string | null)[]; // one per file
  files: Blob[];         // stamped JPEGs (kept in the offline queue as Blobs)
}

export async function listPaidStamps(): Promise<PaidStamp[]> {
  const rows = must(await supabase.from("paid_stamps").select("*").order("stamp_date", { ascending: false }).order("created_at", { ascending: false }));
  return (rows as Row[]).map(fromRow);
}

/** Uploads the photos, then saves the row. Safe to repeat: uploads
 * overwrite the same paths and a second insert hits the same id. */
export async function createPaidStamp(p: NewPaidStamp): Promise<PaidStamp> {
  const paths: string[] = [];
  for (const [i, blob] of p.files.entries()) {
    const path = `${p.farmId}/${p.id}/${String(i + 1).padStart(2, "0")}.jpg`;
    const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: true });
    if (up.error) throw up.error;
    paths.push(path);
  }
  const row = {
    id: p.id, farm_id: p.farmId, stamp_date: p.stampDate,
    vendor_id: p.vendorId, vendor_name: p.vendorName,
    invoice_no: p.invoiceNo?.trim() || null, note: p.note?.trim() || null, photos: paths,
    expense_ids: p.expenseIds?.some(Boolean) ? p.expenseIds : [],
  };
  return fromRow(must(await supabase.from("paid_stamps").insert(row).select().single<Row>()));
}

export async function deletePaidStamp(s: { id: string; photos: string[] }): Promise<void> {
  must(await supabase.from("paid_stamps").delete().eq("id", s.id));
  if (s.photos.length) await supabase.storage.from(BUCKET).remove(s.photos);
}

/** Short-lived links to view the private photos. */
export async function paidStampUrls(paths: string[]): Promise<string[]> {
  if (!paths.length) return [];
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 60 * 60);
  if (error) throw error;
  return paths.map((p) => data.find((d) => d.path === p)?.signedUrl ?? "");
}

export async function downloadPaidStampPhoto(path: string): Promise<Blob> {
  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error) throw error;
  return data;
}
