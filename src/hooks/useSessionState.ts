import { useEffect, useState } from "react";

// useState that survives leaving the page and coming back (e.g. opening a
// report and pressing back). Kept in sessionStorage, so it resets when the
// app is closed. Sets are supported.
const replacer = (_k: string, v: unknown) => (v instanceof Set ? { __set: [...v] } : v);
const reviver = (_k: string, v: unknown) =>
  v && typeof v === "object" && Array.isArray((v as { __set?: unknown }).__set) ? new Set((v as { __set: unknown[] }).__set) : v;

export function useSessionState<T>(key: string, initial: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = sessionStorage.getItem(key);
      if (raw != null) return JSON.parse(raw, reviver) as T;
    } catch { /* ignore */ }
    return typeof initial === "function" ? (initial as () => T)() : initial;
  });
  useEffect(() => {
    try { sessionStorage.setItem(key, JSON.stringify(value, replacer)); } catch { /* ignore */ }
  }, [key, value]);
  return [value, setValue] as const;
}
