// Supabase Edge Function: daily-reminders
//
// Called by pg_cron every morning (07:05 Cambodia time). For each farm it
// builds a short digest — overdue / due-soon debts both ways, payday, and
// budgets crossed since yesterday — and pushes it to the owner and
// managers' phones. Nothing is sent when there is nothing to say.
//
// Auth: the x-cron-secret header must match the secret in Vault, or the
// caller must use the service-role key. Body { dryRun: true } returns the
// digests without sending anything (for checking).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { notifyUsers } from "../_shared/notify.ts";
import { buildDigest } from "../_shared/digest.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RECIPIENT_ROLES = ["owner", "general_manager", "finance_manager"];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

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
    const dryRun = input.dryRun === true;
    const now = Date.now();
    const today = new Date(now + 7 * 3600_000).toISOString().slice(0, 10); // Asia/Phnom_Penh
    const since = new Date(now - 24 * 3600_000).toISOString();
    const monthStart = `${today.slice(0, 7)}-01`;

    const { data: farms, error } = await admin.from("farms").select("id, name, payroll_cycle_start_day");
    if (error) throw error;

    const results = [];
    for (const farm of farms ?? []) {
      const f = farm.id;
      const [sales, customers, expenses, vendors, workers, payments, categories, people] = await Promise.all([
        admin.from("sales").select("customer_id, total_revenue, amount_paid, currency, exchange_rate, due_date").eq("farm_id", f).eq("paid", false),
        admin.from("customers").select("id, name").eq("farm_id", f),
        admin.from("expenses").select("vendor_id, vendor, amount_khr, due_date, paid, category, date, created_at").eq("farm_id", f).or(`paid.eq.false,date.gte.${monthStart}`),
        admin.from("vendors").select("id, name").eq("farm_id", f),
        admin.from("workers").select("id, name, wage_type, status, start_date").eq("farm_id", f),
        admin.from("payroll_payments").select("worker_id, wage_type, cycle_start").eq("farm_id", f).gte("cycle_start", `${Number(today.slice(0, 4)) - 1}-01-01`),
        admin.from("expense_categories").select("key, name, monthly_budget").eq("farm_id", f),
        admin.from("profiles").select("id, role, status").eq("farm_id", f),
      ]);
      for (const r of [sales, customers, expenses, vendors, workers, payments, categories, people]) if (r.error) throw r.error;

      const digest = buildDigest({
        today, since, payrollStartDay: farm.payroll_cycle_start_day ?? 1,
        sales: (sales.data ?? []).map((s) => ({ ...s, total_revenue: Number(s.total_revenue), amount_paid: Number(s.amount_paid), exchange_rate: Number(s.exchange_rate) })),
        customers: customers.data ?? [],
        expenses: (expenses.data ?? []).map((e) => ({ ...e, amount_khr: Number(e.amount_khr) })),
        vendors: vendors.data ?? [],
        workers: workers.data ?? [],
        payments: payments.data ?? [],
        categories: (categories.data ?? []).map((c) => ({ ...c, monthly_budget: c.monthly_budget == null ? null : Number(c.monthly_budget) })),
      });

      const recipients = (people.data ?? []).filter((p) => RECIPIENT_ROLES.includes(p.role) && p.status !== "inactive").map((p) => p.id);
      if (digest.lines.length === 0 || dryRun) {
        results.push({ farm: farm.name, lines: digest.lines, recipients: recipients.length, sent: 0, dryRun });
        continue;
      }
      const r = await notifyUsers(admin, { userIds: recipients }, {
        title: `🌳 ${farm.name ?? "ចម្ការ"} — រំលឹកថ្ងៃនេះ`,
        body: digest.lines.join("\n"),
        url: digest.url,
        tag: digest.tag,
      });
      results.push({ farm: farm.name, lines: digest.lines, recipients: recipients.length, ...r });
    }
    return json({ ok: true, today, results });
  } catch (e) {
    return json({ error: (e as Error)?.message || String(e) }, 500);
  }
});
