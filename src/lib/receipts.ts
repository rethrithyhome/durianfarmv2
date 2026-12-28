import type { PaidStamp } from "@/api";
import type { Expense, Receipt } from "@/types/domain";

type WithReceipts = Pick<Expense, "receiptUrl" | "receiptName" | "moreReceipts">;

/** Most pages one expense can hold. */
export const MAX_RECEIPTS = 6;

/** Every page attached to an expense, in order. */
export const receiptsOf = (e: WithReceipts): Receipt[] =>
  [...(e.receiptUrl ? [{ url: e.receiptUrl, name: e.receiptName }] : []), ...(e.moreReceipts ?? [])];

/** The same pages as the expense stores them. */
export const receiptFields = ([first, ...rest]: Receipt[]) =>
  ({ receiptUrl: first?.url ?? null, receiptName: first?.name ?? null, moreReceipts: rest });

/** Receipts are photos or PDFs; only photos can be stamped. */
export const isPdf = (r: Receipt) => /\.pdf($|\?)/i.test(r.url) || /\.pdf$/i.test(r.name ?? "");
export const photosOf = (e: WithReceipts) => receiptsOf(e).filter((r) => !isPdf(r));

/** Has a receipt photo that can be stamped "paid". */
export const canStamp = (e: WithReceipts) => photosOf(e).length > 0;

/** The newest stamped copy of an expense's receipt, if there is one:
 * its first photo, and how many of the photos are this expense's. */
export function stampOf(stamps: PaidStamp[], expenseId: string): { id: string; photo: number; count: number } | null {
  for (const s of stamps) {
    const photo = s.expenseIds.indexOf(expenseId);
    if (photo >= 0) return { id: s.id, photo, count: s.expenseIds.filter((x) => x === expenseId).length };
  }
  return null;
}
