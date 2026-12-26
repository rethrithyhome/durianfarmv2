import { ClipboardCheck, Receipt, Stamp, type LucideIcon } from "lucide-react";
import type { FarmSettings, Role, TabKey } from "@/types/domain";
import { can, currentTabKey, getVisibleTabs } from "@/lib/permissions";

// Most-used pages first, the same on phones, tablets and computers.
const ORDER: TabKey[] = ["home", "expenses", "payroll", "workers", "trees", "sales", "settings"];

export const orderedTabs = (role: Role, visibility: FarmSettings["visibility"]) =>
  getVisibleTabs(role, visibility).sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key));

/** The tab to light: a page opened from the ＋ menu keeps its own tab lit. */
export function litTabKey(pathname: string): TabKey {
  const key = currentTabKey(pathname);
  return ({ attendance: "payroll", "paid-stamp": "expenses" } as Record<string, TabKey>)[key] ?? key;
}

export interface AddAction { key: string; label: string; icon: LucideIcon; to: string }

/** What ＋ can add for this role, most used first. */
export function addActions(role: Role, visibility: FarmSettings["visibility"]): AddAction[] {
  const tabs = getVisibleTabs(role, visibility);
  const sees = (key: TabKey) => tabs.some((t) => t.key === key);
  return [
    ...(sees("expenses") && can(role, "addExpense") ? [{ key: "expense", label: "ចំណាយថ្មី", icon: Receipt, to: "/expenses?new=1" }] : []),
    ...(sees("payroll") && can(role, "logWork") ? [{ key: "attendance", label: "កត់វត្តមានកម្មករ", icon: ClipboardCheck, to: "/attendance" }] : []),
    ...(sees("expenses") && can(role, "addExpense") ? [{ key: "stamp", label: "បោះត្រា «ទូទាត់រួច»", icon: Stamp, to: "/paid-stamp" }] : []),
  ];
}
