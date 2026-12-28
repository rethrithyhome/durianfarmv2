import { zipSync } from "fflate";
import { supabase } from "@/lib/supabaseClient";
import { receiptsOf } from "@/lib/receipts";
import type { Receipt } from "@/types/domain";

/*
 * Photo backup: every photo the farm has uploaded, gathered from the
 * records that point to them, in one ZIP with readable folder names.
 * The Excel/weekly backups hold the records only; this is the photos.
 */

export interface PhotoFile { path: string; url?: string; privatePath?: string }

const safe = (s: string | null | undefined) =>
  (s ?? "").replace(/[\\/:*?"<>|\n\r]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
const extOf = (url: string) => {
  const m = /\.(jpe?g|png|webp|gif|pdf|heic)(?:$|\?)/i.exec(url);
  return m ? m[1].toLowerCase() : "jpg";
};

async function all(table: string, cols: string): Promise<Record<string, unknown>[]> {
  const out: Record<string, unknown>[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select(cols).range(from, from + 999);
    if (error) throw error;
    out.push(...((data ?? []) as unknown as Record<string, unknown>[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/** month: "YYYY-MM" limits receipts and stamped receipts to that month;
 * "" = everything. Worker, tree and logo photos are always included. */
export async function listFarmPhotos(month: string): Promise<PhotoFile[]> {
  const inMonth = (d: unknown) => !month || String(d ?? "").startsWith(month);
  const files: PhotoFile[] = [];
  const used = new Set<string>();
  const add = (path: string, f: Omit<PhotoFile, "path">) => {
    let p = path, n = 2;
    while (used.has(p)) p = path.replace(/(\.[^.]+)$/, ` (${n++})$1`);
    used.add(p); files.push({ path: p, ...f });
  };

  const [expenses, workers, trees, stamps, farms] = await Promise.all([
    all("expenses", "date,category,invoice_no,vendor,receipt_url,more_receipts"),
    all("workers", "name,photo_url"),
    all("trees", "code,photo_url"),
    all("paid_stamps", "stamp_date,vendor_name,invoice_no,photos").catch(() => []),
    all("farms", "logo_url"),
  ]);

  for (const e of expenses) {
    if (!inMonth(e.date)) continue;
    const pages = receiptsOf({ receiptUrl: e.receipt_url as string | null, moreReceipts: e.more_receipts as Receipt[] | null ?? [] });
    const name = [e.date, safe(e.vendor as string), safe(e.invoice_no as string)].filter(Boolean).join(" ");
    pages.forEach(({ url }, i) => add(`វិក្កយបត្រចំណាយ/${name}${pages.length > 1 ? ` សន្លឹក${i + 1}` : ""}.${extOf(url)}`, { url }));
  }
  for (const s of stamps) {
    if (!inMonth(s.stamp_date)) continue;
    const folder = [s.stamp_date, safe(s.vendor_name as string), safe(s.invoice_no as string)].filter(Boolean).join(" ");
    (s.photos as string[] ?? []).forEach((p, i) => add(`បោះត្រាទូទាត់រួច/${folder}/${String(i + 1).padStart(2, "0")}.jpg`, { privatePath: p }));
  }
  for (const w of workers) {
    const url = w.photo_url as string | null;
    if (url) add(`កម្មករ/${safe(w.name as string) || "worker"}.${extOf(url)}`, { url });
  }
  for (const t of trees) {
    const url = t.photo_url as string | null;
    if (url) add(`ដើមទុរេន/${safe(t.code as string) || "tree"}.${extOf(url)}`, { url });
  }
  for (const f of farms) {
    const url = f.logo_url as string | null;
    if (url && /^https?:/.test(url)) add(`logo.${extOf(url)}`, { url });
  }
  return files;
}

/** Downloads the files (4 at a time) and zips them. Files that can't be
 * fetched are listed in "មិនបានទាញ.txt" inside the ZIP instead of
 * failing the whole backup. */
export async function buildPhotoZip(files: PhotoFile[], onProgress: (done: number, total: number) => void): Promise<Blob> {
  const entries: Record<string, Uint8Array> = {};
  const failed: string[] = [];
  let done = 0, next = 0;
  const worker = async () => {
    while (next < files.length) {
      const f = files[next++];
      try {
        let blob: Blob;
        if (f.privatePath) {
          const { data, error } = await supabase.storage.from("paid-stamps").download(f.privatePath);
          if (error || !data) throw error ?? new Error("download failed");
          blob = data;
        } else {
          const res = await fetch(f.url!);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          blob = await res.blob();
        }
        entries[f.path] = new Uint8Array(await blob.arrayBuffer());
      } catch (e) {
        failed.push(`${f.path} — ${(e as Error)?.message ?? e}`);
      }
      onProgress(++done, files.length);
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  if (failed.length) entries["មិនបានទាញ.txt"] = new TextEncoder().encode(failed.join("\n"));
  const zip = zipSync(entries, { level: 0 }); // photos are already compressed
  return new Blob([zip as Uint8Array<ArrayBuffer>], { type: "application/zip" });
}
