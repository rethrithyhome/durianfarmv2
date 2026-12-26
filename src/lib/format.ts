export const uid = (): string => Math.random().toString(36).slice(2, 10);
export const thisYear = new Date().getFullYear();

export const KH_MONTHS = ["មករា", "កុម្ភៈ", "មីនា", "មេសា", "ឧសភា", "មិថុនា", "កក្កដា", "សីហា", "កញ្ញា", "តុលា", "វិច្ឆិកា", "ធ្នូ"];

export function fmtDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getDate()} ${KH_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "1–7 ធ្នូ 2026", or both months when the range crosses one. */
export function fmtPeriod(from?: string | null, to?: string | null): string {
  if (!from || !to) return fmtDate(from ?? to);
  if (from === to) return fmtDate(from);
  const a = new Date(from), b = new Date(to);
  if (from.slice(0, 7) === to.slice(0, 7)) return `${a.getDate()}–${fmtDate(to)}`;
  return `${a.getDate()} ${KH_MONTHS[a.getMonth()]}${a.getFullYear() === b.getFullYear() ? "" : ` ${a.getFullYear()}`} – ${fmtDate(to)}`;
}

export function fmtMoney(n?: number | null): string {
  return `${Number(n) < 0 ? "-" : ""}$${Math.abs(Number(n || 0)).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

/** YYYY-MM-DD in the phone's own time zone. (toISOString() is UTC, which
 * in Cambodia (UTC+7) gives yesterday's date before 7am.) */
export function localISO(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function todayISO(): string {
  return localISO(new Date());
}
/** First and last day of the month `offset` months from now (0 = this month). */
export function monthRange(offset = 0): { start: string; end: string } {
  const now = new Date();
  return {
    start: localISO(new Date(now.getFullYear(), now.getMonth() + offset, 1)),
    end: localISO(new Date(now.getFullYear(), now.getMonth() + offset + 1, 0)),
  };
}

/** RFC 4122 v4 UUID — crypto.randomUUID where available (iOS 15.4+),
 * otherwise built from crypto.getRandomValues. */
export function uuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
