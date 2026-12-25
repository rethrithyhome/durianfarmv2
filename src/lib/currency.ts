export type Currency = "KHR" | "USD";

export const DEFAULT_EXCHANGE_RATE = 4100; // ៛ per $1

/** Formats an amount in its own currency.
 * KHR shows as a whole number with thousand separators (៛400,000);
 * USD keeps two decimals ($50.00). The minus sign goes before the
 * symbol (-៛400,000), and an amount that rounds to 0 has none. */
export function fmtCurrency(amount: number | null | undefined, currency: Currency = "KHR"): string {
  const n = Number(amount || 0);
  const digits = currency === "USD" ? 2 : 0;
  const rounded = Number(Math.abs(n).toFixed(digits));
  const sign = n < 0 && rounded > 0 ? "-" : "";
  const symbol = currency === "USD" ? "$" : "៛";
  return `${sign}${symbol}${rounded.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** Converts any amount into KHR, the reporting base currency. */
export function toKhr(amount: number, currency: Currency, rate: number): number {
  return currency === "USD" ? amount * rate : amount;
}

/** Converts a KHR amount back into the given currency. */
export function fromKhr(amountKhr: number, currency: Currency, rate: number): number {
  return currency === "USD" ? amountKhr / rate : amountKhr;
}

/**
 * Shows the amount as it was entered, plus its KHR equivalent in
 * parentheses when the entry wasn't already in KHR — so the person sees
 * both the figure they typed and what it means in the base currency.
 */
export function fmtWithBase(amount: number, currency: Currency, amountKhr: number): string {
  if (currency === "KHR") return fmtCurrency(amount, "KHR");
  return `${fmtCurrency(amount, "USD")} (≈ ${fmtCurrency(amountKhr, "KHR")})`;
}

export const CURRENCIES: { key: Currency; label: string; symbol: string }[] = [
  { key: "KHR", label: "រៀល", symbol: "៛" },
  { key: "USD", label: "ដុល្លារ", symbol: "$" },
];

/** A sum kept per currency — riel and dollars are never mixed or
 * converted, so a $ expense stays a $ figure in every total. */
export type Totals = Record<Currency, number>;
export const emptyTotals = (): Totals => ({ KHR: 0, USD: 0 });

export function addTotals(t: Totals, amount: number, currency: Currency): Totals {
  t[currency] = (t[currency] ?? 0) + amount;
  return t;
}

export function sumTotals<T extends { amount: number; currency: Currency }>(items: T[]): Totals {
  return items.reduce((t, x) => addTotals(t, x.amount, x.currency), emptyTotals());
}

export const totalsIsZero = (t: Totals): boolean => Math.abs(t.KHR) < 0.5 && Math.abs(t.USD) < 0.005;

/** "៛1,270,000 + $120.00" — only the currencies actually used. */
export function fmtTotals(t: Totals): string {
  const parts: string[] = [];
  if (Math.abs(t.KHR) >= 0.5) parts.push(fmtCurrency(t.KHR, "KHR"));
  if (Math.abs(t.USD) >= 0.005) parts.push(fmtCurrency(t.USD, "USD"));
  return parts.length ? parts.join(" + ") : fmtCurrency(0, "KHR");
}
