import {
  Droplet, Sprout, Bug, Scissors, ShieldAlert, FileText,
  type LucideIcon,
} from "lucide-react";
import { T } from "@/lib/tokens";
import type { CareType, ExpenseCategory, Health, SaleType, YieldEventType } from "@/types/domain";

export interface HealthInfo { key: Health; label: string; color: string }
export const HEALTH_LEVELS: HealthInfo[] = [
  { key: "excellent", label: "ល្អប្រសើរ", color: T.green },
  { key: "normal", label: "ធម្មតា", color: T.teal },
  { key: "needs_care", label: "ត្រូវការថែទាំ", color: T.orange },
  { key: "sick", label: "មានជំងឺ", color: T.red },
];
export const healthInfo = (k: Health): HealthInfo => HEALTH_LEVELS.find((h) => h.key === k) ?? HEALTH_LEVELS[1];

export interface CareTypeInfo { key: CareType; label: string; icon: LucideIcon; color: string }
export const CARE_TYPES: CareTypeInfo[] = [
  { key: "watering", label: "ស្រោចទឹក", icon: Droplet, color: T.teal },
  { key: "fertilizing", label: "ដាក់ជី", icon: Sprout, color: T.green },
  { key: "pesticide", label: "បាញ់ថ្នាំ", icon: Bug, color: T.brown },
  { key: "pruning", label: "កាត់មែក", icon: Scissors, color: T.amber },
  { key: "treatment", label: "ព្យាបាលជំងឺ", icon: ShieldAlert, color: T.red },
  { key: "other", label: "ផ្សេងៗ", icon: FileText, color: T.gray },
];
export const careInfo = (k: CareType): CareTypeInfo => CARE_TYPES.find((c) => c.key === k) ?? CARE_TYPES[5];

export interface YieldEventInfo { key: YieldEventType; label: string; color: string; needsHarvestInfo: boolean }
export const YIELD_EVENT_TYPES: YieldEventInfo[] = [
  { key: "fallen", label: "ជ្រុះ", color: T.amber, needsHarvestInfo: false },
  { key: "rotten", label: "ស្អុយ/ខូច", color: T.red, needsHarvestInfo: false },
  { key: "harvested", label: "បេះផ្លែស្អាត", color: T.green, needsHarvestInfo: true },
  { key: "ripeFallen", label: "ទុំជ្រុះ", color: T.teal, needsHarvestInfo: false },
];
export const yieldEventInfo = (k: YieldEventType): YieldEventInfo =>
  YIELD_EVENT_TYPES.find((y) => y.key === k) ?? YIELD_EVENT_TYPES[0];

export interface ExpenseCategoryInfo { key: ExpenseCategory; label: string }
export const EXPENSE_CATEGORIES: ExpenseCategoryInfo[] = [
  { key: "seedling", label: "ដើមកូន/សម្ភារៈដាំដុះ" },
  { key: "fertilizer", label: "ជី" },
  { key: "pesticide", label: "ថ្នាំបាញ់" },
  { key: "labor", label: "ប្រាក់ខែកម្មករ" },
  { key: "equipment", label: "ឧបករណ៍" },
  { key: "transport", label: "ដឹកជញ្ជូន" },
  { key: "packaging", label: "វេចខ្ចប់" },
  { key: "salesCost", label: "ចំណាយផ្នែកលក់" },
  { key: "food", label: "ម្ហូបអាហារ" },
  { key: "fuel", label: "ប្រេង/ម៉ាស៊ូត" },
  { key: "services", label: "សេវាកម្ម" },
  { key: "other", label: "ផ្សេងៗ" },
];
/** Built-in defaults only — screens should use useCategoryOptions(),
 * which reads the farm's own (editable) category list. */
export const expenseInfo = (k: ExpenseCategory): ExpenseCategoryInfo =>
  EXPENSE_CATEGORIES.find((e) => e.key === k) ?? EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
/** Categories the app itself depends on: payroll records wages as
 * "labor", and "other" is the fallback. Rename-only, never deleted. */
export const LOCKED_EXPENSE_CATEGORIES: string[] = ["labor", "other"];

export const SALE_TYPES: { key: SaleType; label: string }[] = [
  { key: "retail", label: "លក់រាយ" },
  { key: "wholesale", label: "លក់ដុំ" },
];

export const GENDER_LABELS: Record<string, string> = { male: "ប្រុស", female: "ស្រី", other: "ផ្សេងៗ" };
export function genderColor(g?: string | null): string {
  return g === "male" ? T.teal : g === "female" ? T.pink : T.gray;
}
