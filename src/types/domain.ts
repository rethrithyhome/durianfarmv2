import type { Currency } from "@/lib/currency";
export type { Currency };

export type Role = "owner" | "general_manager" | "finance_manager" | "team_lead" | "skilled_worker" | "sales";

export type Health = "excellent" | "normal" | "needs_care" | "sick";

export type CareType = "watering" | "fertilizing" | "pesticide" | "pruning" | "treatment" | "other";

export type YieldEventType = "fallen" | "rotten" | "harvested" | "ripeFallen";

/** Built-in category keys ("seedling", "labor", …) or the key of a
 * category the farm added itself — categories are editable per farm. */
export type ExpenseCategory = string;

export interface ExpenseCategoryDef {
  id: string;
  key: string;
  name: string;
  sortOrder: number;
  /** Monthly spending limit in riel; null/undefined = no budget. */
  monthlyBudget?: number | null;
}

/** A shop, depot or supplier that expenses are bought from (and owed to). */
export interface Vendor {
  id: string;
  name: string;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
}

export type SaleType = "retail" | "wholesale";

export type Status = "active" | "inactive";

export type WageType = "monthly" | "hourly";
/** How a daily worker's pay is calculated: by hours worked, or by an
 * amount entered for each individual day. */
export type DailyRateMode = "hourly" | "daily";
export type Gender = "male" | "female" | "other";

export interface Worker {
  id: string;
  name: string;
  phone?: string | null;
  position?: string | null;
  specialty?: string | null;
  plot?: string | null;
  status: Status;
  photo?: string | null;
  notes?: string | null;
  // Payroll — each worker has their own rate, set individually, so
  // different people can be paid differently for the same work.
  gender?: Gender | null;
  birthDate?: string | null;
  idDocUrl?: string | null;   // scanned ID / contract (PDF or image)
  idDocName?: string | null;  // original filename, for display
  wageType: WageType;
  wageRate: number;          // monthly salary, or per-hour rate
  wageCurrency: Currency;
  dailyRateMode?: DailyRateMode | null; // only for wageType === "hourly"
  startDate?: string | null; // first day of work; pro-rates a partial first cycle
  team?: string | null;              // crew / farm, for the daily attendance sheet
  defaultDayAmount?: number | null;  // a full day's pay (✓ in the attendance book)
}

export interface WorkLog {
  id: string;
  workerId: string;
  date: string;
  hours: number;         // used when dailyRateMode === "hourly"
  /** Amount actually earned that day, entered per day. Used when
   * dailyRateMode === "daily", where the sum varies with how much of the
   * day was worked (a full day vs leaving an hour early, etc). */
  dayAmount?: number | null;
  note?: string | null;
  paymentId?: string | null; // null = not yet paid out
}

export interface PayrollPayment {
  id: string;
  workerId: string;
  wageType: WageType;
  hoursPaid?: number | null;  // hourly payments: hours settled by this payment
  cycleStart: string;         // period covered — a monthly cycle, or any chosen range
  cycleEnd: string;
  amount: number;            // in the currency it was paid in
  currency: Currency;
  amountKhr: number;         // converted at the time of payment
  exchangeRate: number;      // rate used, frozen at payment time
  paidDate: string;
  expenseId?: string | null;
  note?: string | null;
}

export interface Tree {
  id: string;
  code: string;
  plot?: string | null;
  variety?: string | null;
  plantedDate?: string | null;
  health: Health;
  notes?: string | null;
  photo?: string | null;
  lat?: number | null;
  lng?: number | null;
}

export interface CareLog {
  id: string;
  treeId: string;
  type: CareType;
  date: string;
  workerId?: string | null;
  note?: string | null;
}

export interface YieldCycle {
  id: string;
  treeId: string;
  year: number;
  flowerDate?: string | null;
  initialCount: number;
  note?: string | null;
}

export interface YieldEvent {
  id: string;
  treeId: string;
  cycleId: string;
  type: YieldEventType;
  quantity: number;
  date: string;
  weightKg?: number | null;
  destination?: string | null; // sale_locations.id
  workerId?: string | null;
  photo?: string | null;
}

/** One page of an invoice: a photo or a PDF. */
export interface Receipt { url: string; name?: string | null }

export interface Expense {
  id: string;
  category: ExpenseCategory;
  amount: number;            // as entered, in `currency`
  currency: Currency;
  amountKhr: number;         // converted to base currency at entry time
  exchangeRate: number;      // rate used, frozen so history never shifts
  date: string;              // when the expense was incurred
  paid: boolean;             // false = bought on credit, not yet settled
  paidDate?: string | null;  // when it was actually settled (null if unpaid)
  vendorId?: string | null;  // vendors.id — the shop/depot it was bought from
  vendor?: string | null;    // vendor name (legacy free text, kept in sync)
  invoiceNo?: string | null; // supplier's invoice / receipt number
  receiptUrl?: string | null;  // scanned receipt/invoice (PDF or image)
  receiptName?: string | null; // original filename, for display
  moreReceipts?: Receipt[];  // further pages; read them all with receiptsOf()
  treeId?: string | null;
  note?: string | null;
  dueDate?: string | null;   // when we promised to pay (unpaid only)
  periodStart?: string | null; // set when this one entry sums up several days
  periodEnd?: string | null;
  dupOk?: string[];          // expenses confirmed to be different from this one
}

export interface SaleLocation {
  id: string;
  name: string;
  type: SaleType;
  area?: string | null;
  notes?: string | null;
}

export interface Customer {
  id: string;
  name: string;
  phone?: string | null;
  type: SaleType;
  address?: string | null;
  notes?: string | null;
}

export interface Sale {
  id: string;
  locationId?: string | null;
  customerId?: string | null;
  saleType: SaleType;
  date: string;
  quantity: number;
  weightKg: number;
  unitPrice: number;            // as entered, in `currency`
  totalRevenue: number;         // as entered, in `currency`
  currency: Currency;
  totalRevenueKhr: number;      // converted to base currency at entry time
  exchangeRate: number;         // rate used, frozen so history never shifts
  note?: string | null;
  /** false = sold on credit, the customer still owes part or all of it. */
  paid: boolean;
  /** Received so far while unpaid (in `currency`) — a deposit or part payment. */
  amountPaid: number;
  paidDate?: string | null;     // when fully settled
  dueDate?: string | null;      // date the customer promised to pay
}

export interface UserProfile {
  id: string;
  farmId?: string | null;
  name: string;
  email?: string | null;
  phone?: string | null;
  role: Role;
  plots: string[];
  status: Status;
  photo?: string | null;
  notes?: string | null;
}

export type TabKey = "home" | "workers" | "payroll" | "trees" | "expenses" | "sales" | "settings";

export interface RoleVisibility {
  home: boolean;
  workers: boolean;
  payroll: boolean;
  trees: boolean;
  expenses: boolean;
  sales: boolean;
  settings: boolean;
}

export interface FarmSettings {
  farmName: string;
  logo: string | null;
  ownerPin: string;
  theme: string;
  exchangeRate: number;          // ៛ per $1, set manually by the owner
  payrollCycleStartDay: number;  // 1–28; e.g. 15 means the 15th–14th
  visibility: Partial<Record<Role, Partial<RoleVisibility>>>;
}

export interface HarvestBatch {
  id: string;
  batchCode: string;
  packedDate: string;
  destination?: string | null;
  notes?: string | null;
  eventIds: string[]; // yield_event ids included in this batch
}

export interface TraceTreeInfo {
  treeCode: string;
  plot?: string | null;
  variety?: string | null;
  harvestDate: string;
  quantity: number;
  weightKg?: number | null;
  careLogs: { date: string; type: string; note?: string | null }[];
}

export interface TraceBatchResult {
  farmName: string;
  farmLogo?: string | null;
  batchCode: string;
  packedDate: string;
  destination?: string | null;
  trees: TraceTreeInfo[];
}
