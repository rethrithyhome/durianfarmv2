import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import * as api from "@/api";
import type { UserProfile } from "@/types/domain";

interface AuthState {
  loading: boolean;
  session: Session | null;
  profile: UserProfile | null;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

// The profile (name, role, farm) is kept on the phone too, so the app
// opens straight away — even with a weak or no signal — and refreshes it
// in the background.
const PROFILE_KEY = "durian-profile";
function cachedProfile(userId: string): UserProfile | null {
  try {
    const p = JSON.parse(localStorage.getItem(PROFILE_KEY) || "null") as UserProfile | null;
    return p && p.id === userId ? p : null;
  } catch { return null; }
}
function storeProfile(p: UserProfile | null) {
  try { if (p) localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); else localStorage.removeItem(PROFILE_KEY); } catch { /* ignore */ }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const userRef = useRef<string | null>(null);

  const loadProfile = useCallback(async (userId: string) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const p = await api.getMyProfile(userId);
        if (userRef.current !== userId) return; // signed out meanwhile
        setProfile(p); storeProfile(p);
        return;
      } catch (err) {
        console.error(err);
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      }
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (userRef.current) await loadProfile(userRef.current);
  }, [loadProfile]);

  useEffect(() => {
    // Keep this callback synchronous and quick: Supabase waits for it
    // before finishing a sign-in or token refresh, and every request
    // waits for that. The profile is fetched afterwards (setTimeout).
    const unsub = api.onAuthChange((event, sess) => {
      setSession(sess);
      const uid = sess?.user.id ?? null;
      if (!uid) {
        userRef.current = null;
        setProfile(null); storeProfile(null); setLoading(false);
        return;
      }
      const sameUser = userRef.current === uid;
      userRef.current = uid;
      // A token refresh (every hour, or when the app comes back to the
      // front) doesn't change who is signed in: nothing to reload.
      if (sameUser && event === "TOKEN_REFRESHED") return;
      const cached = cachedProfile(uid);
      if (cached) { setProfile((p) => p ?? cached); setLoading(false); }
      setTimeout(() => { loadProfile(uid).finally(() => setLoading(false)); }, 0);
    });
    return unsub;
  }, [loadProfile]);

  return (
    <AuthContext.Provider value={{ loading, session, profile, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
