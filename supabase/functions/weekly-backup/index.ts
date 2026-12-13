// Supabase Edge Function: weekly-backup
//
// Called by pg_cron every Sunday morning. For each farm it copies every
// table into one gzip'd JSON file in the private "backups" Storage bucket
// (<farm_id>/<YYYY-MM-DD>.json.gz) and keeps the newest KEEP files. The
// owner can download any of them from Settings → Backup.
//
// Auth: same as daily-reminders — the x-cron-secret header (checked
// against Vault) or the service-role key. Body { farmId } limits the run
// to one farm.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const BUCKET = "backups";
const KEEP = 12; // about three months of weekly copies

// Keep in step with TABLES in src/components/settings/BackupSection.tsx.
const TABLES = [
  "expenses", "vendors", "expense_categories", "workers", "work_logs", "payroll_payments",
  "trees", "care_logs", "yield_cycles", "yield_events", "harvest_batches",
  "sales", "customers", "sale_locations", "profiles", "audit_logs", "paid_stamps",
];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

// deno-lint-ignore no-explicit-any
async function fetchAll(admin: any, table: string, farmId: string) {
  const out: unknown[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await admin.from(table).select("*").eq("farm_id", farmId).order("id").range(from, from + page - 1);
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...(data ?? []));
    if (!data || data.length < page) break;
  }
  return out;
}

async function gzip(text: string): Promise<Uint8Array> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

Deno.serve(async (req) => {
  try {
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const secret = req.headers.get("x-cron-secret") ?? "";
    let allowed = token === SERVICE_ROLE_KEY;
    if (!allowed && secret) {
      const { data } = await admin.rpc("push_check_cron_secret", { secret });
      allowed = data === true;
    }
    if (!allowed) return json({ error: "Unauthorized" }, 401);

    const input = await req.json().catch(() => ({}));
    const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10); // Asia/Phnom_Penh

    let q = admin.from("farms").select("*");
    if (input.farmId) q = q.eq("id", input.farmId);
    const { data: farms, error } = await q;
    if (error) throw error;

    const results = [];
    for (const farm of farms ?? []) {
      const tables: Record<string, unknown[]> = {};
      const counts: Record<string, number> = {};
      for (const t of TABLES) {
        tables[t] = await fetchAll(admin, t, farm.id);
        counts[t] = tables[t].length;
      }
      const file = { format: "jeslekafarm-backup", version: 1, created_at: new Date().toISOString(), farm, counts, tables };
      const body = await gzip(JSON.stringify(file));
      const path = `${farm.id}/${today}.json.gz`;
      const up = await admin.storage.from(BUCKET).upload(path, body, { contentType: "application/gzip", upsert: true });
      if (up.error) throw up.error;

      // Prune: keep the newest KEEP files (names sort by date).
      const { data: list } = await admin.storage.from(BUCKET).list(farm.id, { limit: 1000, sortBy: { column: "name", order: "desc" } });
      const old = (list ?? []).filter((f: { name: string }) => f.name.endsWith(".json.gz")).slice(KEEP).map((f: { name: string }) => `${farm.id}/${f.name}`);
      if (old.length) await admin.storage.from(BUCKET).remove(old);

      results.push({ farm: farm.name, path, bytes: body.length, rows: Object.values(counts).reduce((a, n) => a + n, 0), pruned: old.length });
    }
    return json({ ok: true, today, results });
  } catch (e) {
    return json({ error: (e as Error)?.message || String(e) }, 500);
  }
});
