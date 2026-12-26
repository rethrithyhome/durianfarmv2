import type { PaidStamp } from "@/api";
import type { Expense } from "@/types/domain";

/** Receipts are photos or PDFs; only photos can be stamped. */
export const isPdfReceipt = (e: Pick<Expense, "receiptUrl" | "receiptName">) =>
  /\.pdf($|\?)/i.test(e.receiptUrl ?? "") || /\.pdf$/i.test(e.receiptName ?? "");

/** Has a receipt photo that can be stamped "paid". */
export const canStamp = (e: Pick<Expense, "receiptUrl" | "receiptName">) => !!e.receiptUrl && !isPdfReceipt(e);

/** The newest stamped copy of an expense's receipt, if there is one. */
export function stampOf(stamps: PaidStamp[], expenseId: string): { id: string; photo: number } | null {
  for (const s of stamps) {
    const photo = s.expenseIds.indexOf(expenseId);
    if (photo >= 0) return { id: s.id, photo };
  }
  return null;
}
