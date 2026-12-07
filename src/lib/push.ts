import { supabase, DEFAULT_FARM_ID } from "@/lib/supabaseClient";

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const base64Safe = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64Safe);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function sameKey(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

export function pushSupported(): boolean {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export async function getPushPermissionState(): Promise<NotificationPermission | "unsupported"> {
  if (!pushSupported()) return "unsupported";
  return Notification.permission;
}

/** Requests permission (if needed), subscribes via the Push API, and
 * saves the subscription so the send-push Edge Function can find it
 * later. Safe to call again — upserts on (farm_id, endpoint). */
/** The server's VAPID public key (kept in Supabase Vault, created on first use). */
async function serverPublicKey(): Promise<string> {
  const { data, error } = await supabase.functions.invoke("send-push", { body: { action: "public-key" } });
  if (error || !data?.publicKey) throw new Error("មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេការជូនដំណឹងបានទេ — សូមពិនិត្យអ៊ីនធឺណិត");
  return data.publicKey as string;
}

export async function enablePush(farmId: string = DEFAULT_FARM_ID): Promise<void> {
  if (!pushSupported()) throw new Error("ឧបករណ៍នេះមិនគាំទ្រការជូនដំណឹងទេ");
  const vapidKey = await serverPublicKey();

  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("សូមអនុញ្ញាតការជូនដំណឹងក្នុង browser");

  const registration = await navigator.serviceWorker.ready;
  let sub = await registration.pushManager.getSubscription();
  // A subscription made with a different (old) key can't receive our
  // messages — drop it and subscribe again with the current key.
  const current = sub?.options.applicationServerKey;
  if (sub && current && !sameKey(new Uint8Array(current), urlBase64ToUint8Array(vapidKey))) {
    await sub.unsubscribe();
    sub = null;
  }
  if (!sub) {
    sub = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidKey),
    });
  }

  const { data: { user } } = await supabase.auth.getUser();
  const json = sub.toJSON();
  const res = await supabase.from("push_subscriptions").upsert(
    {
      farm_id: farmId,
      user_id: user?.id ?? null,
      endpoint: sub.endpoint,
      p256dh: json.keys?.p256dh ?? "",
      auth: json.keys?.auth ?? "",
    },
    { onConflict: "endpoint" }
  );
  if (res.error) throw res.error;
}

export async function disablePush(): Promise<void> {
  if (!pushSupported()) return;
  const registration = await navigator.serviceWorker.ready;
  const sub = await registration.pushManager.getSubscription();
  if (sub) {
    await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
    await sub.unsubscribe();
  }
}

export async function isPushEnabled(): Promise<boolean> {
  if (!pushSupported()) return false;
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) return false;
  const sub = await registration.pushManager.getSubscription();
  return !!sub;
}

/** Sends a test notification to this user's own devices. Returns how many were reached. */
export async function sendTestPush(): Promise<{ sent: number; total: number }> {
  const { data, error } = await supabase.functions.invoke("send-push", { body: { action: "test" } });
  if (error) throw new Error("ផ្ញើសាកល្បងមិនបានទេ — សូមពិនិត្យអ៊ីនធឺណិត");
  return { sent: data?.sent ?? 0, total: data?.total ?? 0 };
}

/** iPhone/iPad only allow web notifications for apps added to the Home Screen. */
export function needsHomeScreenInstall(): boolean {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
  return ios && !standalone;
}
