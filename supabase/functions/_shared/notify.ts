// Shared by send-push and daily-reminders: VAPID keys from Vault, and
// delivery to every device a set of users has subscribed from.
import { generateVapidKeys, sendWebPush, type VapidKeys } from "./webpush.ts";

// deno-lint-ignore no-explicit-any
type Admin = any; // a supabase-js client created with the service-role key

let cached: VapidKeys | null = null;

/** The farm's VAPID key pair; generated and stored in Vault on first use. */
export async function loadVapidKeys(admin: Admin): Promise<VapidKeys> {
  if (cached) return cached;
  const { data, error } = await admin.rpc("push_vapid_keys");
  if (error) throw error;
  if (data?.publicKey) return (cached = data as VapidKeys);
  const fresh = await generateVapidKeys();
  const saved = await admin.rpc("push_save_vapid_keys", { keys: fresh });
  if (saved.error) throw saved.error;
  return (cached = saved.data as VapidKeys);
}

export interface Notice { title: string; body?: string; url?: string; tag?: string }

/** Sends `notice` to every subscription of the given users (or a whole
 * farm when userIds is null). Expired subscriptions are removed. */
export async function notifyUsers(admin: Admin, target: { userIds?: string[]; farmId?: string }, notice: Notice) {
  const keys = await loadVapidKeys(admin);
  let q = admin.from("push_subscriptions").select("endpoint, p256dh, auth");
  if (target.userIds) q = q.in("user_id", target.userIds.length ? target.userIds : ["00000000-0000-0000-0000-000000000000"]);
  else if (target.farmId) q = q.eq("farm_id", target.farmId);
  else throw new Error("Provide userIds or farmId");
  const { data: subs, error } = await q;
  if (error) throw error;

  const payload = { title: notice.title, body: notice.body ?? "", url: notice.url ?? "/", tag: notice.tag };
  let sent = 0;
  const failures: { status: number; body?: string }[] = [];
  await Promise.all((subs ?? []).map(async (s: { endpoint: string; p256dh: string; auth: string }) => {
    try {
      const r = await sendWebPush(s, payload, keys, { topic: notice.tag?.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || undefined });
      if (r.ok) sent++;
      else {
        failures.push({ status: r.status, body: r.body?.slice(0, 200) });
        if (r.gone) await admin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
      }
    } catch (e) {
      failures.push({ status: 0, body: String((e as Error)?.message ?? e).slice(0, 200) });
    }
  }));
  return { sent, total: subs?.length ?? 0, failures };
}
