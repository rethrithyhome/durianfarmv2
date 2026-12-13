import { supabase } from "@/lib/supabaseClient";
import type { UserProfile } from "@/types/domain";
import { profileFromRow, type ProfileRow } from "./users";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";

export async function signUp(email: string, password: string, name: string) {
  const res = await supabase.auth.signUp({ email, password, options: { data: { name } } });
  if (res.error) throw res.error;
  return res.data;
}
export async function signIn(email: string, password: string) {
  const res = await supabase.auth.signInWithPassword({ email, password });
  if (res.error) throw res.error;
  return res.data;
}
export async function signOut() {
  await supabase.auth.signOut();
}
export function onAuthChange(callback: (event: AuthChangeEvent, session: Session | null) => void) {
  const { data } = supabase.auth.onAuthStateChange((event, session) => callback(event, session));
  return () => data.subscription.unsubscribe();
}
export async function changeMyPassword(newPassword: string) {
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
}
/** userId from the current session (already known locally) saves a
 * round trip to the auth server on every start. */
export async function getMyProfile(userId?: string): Promise<UserProfile | null> {
  if (!userId) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    userId = user.id;
  }
  const res = await supabase.from("profiles").select("*").eq("id", userId).single<ProfileRow>();
  if (res.error) throw res.error;
  return profileFromRow(res.data);
}
