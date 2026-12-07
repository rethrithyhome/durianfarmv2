// Supabase Edge Function: send-push
//
// Web Push for the farm app. Requests (JSON body):
//   { action: "public-key" }  → any signed-in user: the VAPID public key the
//                                browser needs to subscribe.
//   { action: "test" }        → any signed-in user: a test notification to
//                                their own devices.
//   { userId | farmId, title, body?, url?, tag? }
//                             → the service role, or an owner / manager
//                                sending to people on their own farm.
// Everyone else is refused, so the public anon key can't spam phones.
// VAPID keys are kept in Supabase Vault (see _shared/notify.ts).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { loadVapidKeys, notifyUsers } from "../_shared/notify.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const MANAGERS = ["owner", "general_manager", "finance_manager"];

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const input = await req.json().catch(() => ({}));
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const isService = token === SERVICE_ROLE_KEY;

    let me: { id: string; role: string; farm_id: string | null } | null = null;
    if (!isService) {
      const { data: { user }, error } = await admin.auth.getUser(token);
      if (error || !user) return json({ error: "Unauthorized" }, 401);
      const { data } = await admin.from("profiles").select("id, role, farm_id").eq("id", user.id).single();
      if (!data?.farm_id) return json({ error: "Forbidden" }, 403);
      me = data;
    }

    if (input.action === "public-key") {
      const keys = await loadVapidKeys(admin);
      return json({ publicKey: keys.publicKey });
    }

    if (input.action === "test") {
      if (!me) return json({ error: "Sign in to send a test" }, 400);
      const r = await notifyUsers(admin, { userIds: [me.id] }, {
        title: "ចម្ការទុរេន ✓", body: "ការជូនដំណឹងដំណើរការហើយ! អ្នកនឹងទទួលការរំលឹករៀងរាល់ព្រឹក ម៉ោង ៧។", url: "/settings", tag: "test",
      });
      return json({ ok: true, ...r });
    }

    const { userId, farmId, title, body, url, tag } = input;
    if (!title) return json({ error: "Missing title" }, 400);
    if (me) {
      if (!MANAGERS.includes(me.role)) return json({ error: "Forbidden" }, 403);
      if (farmId && farmId !== me.farm_id) return json({ error: "Forbidden" }, 403);
      if (userId) {
        const { data: target } = await admin.from("profiles").select("farm_id").eq("id", userId).single();
        if (target?.farm_id !== me.farm_id) return json({ error: "Forbidden" }, 403);
      }
    }
    if (!userId && !farmId) return json({ error: "Provide userId or farmId" }, 400);
    const r = await notifyUsers(admin, userId ? { userIds: [userId] } : { farmId }, { title, body, url, tag });
    return json({ ok: true, ...r });
  } catch (e) {
    return json({ error: (e as Error)?.message || String(e) }, 500);
  }
});
