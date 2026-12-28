import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useIsDesktop, useIsWide } from "@/hooks/useIsDesktop";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { useSessionState } from "@/hooks/useSessionState";
import { dueColor, dueLabel, dueState } from "@/lib/debt";
import { budgetImpact, budgetStatus } from "@/lib/budget";
import { ymOf } from "@/lib/profit";
import { BudgetEditor } from "@/components/expenses/BudgetEditor";
import { BudgetOverview } from "@/components/expenses/BudgetOverview";
import { Plus, Pencil, Trash2, Receipt, Wallet, Check, FileText, Store, Search, Settings2, Target, Phone, X, ChevronRight, Printer, CheckCircle2, Stamp, MoreHorizontal, SlidersHorizontal, Copy } from "lucide-react";
import { DuplicateReview } from "@/components/expenses/DuplicateReview";
import { duplicatePairs } from "@/lib/duplicates";
import { MultiSelectFilter } from "@/components/ui/MultiSelectFilter";
import { useAuth } from "@/contexts/AuthContext";
import { usePaidStamps } from "@/hooks/usePaidStamps";
import { canStamp, photosOf, receiptsOf, stampOf } from "@/lib/receipts";
import { useExpenses, useCreateExpense, useUpdateExpense, useDeleteExpense, useSettleExpenses } from "@/hooks/useExpenses";
import { useCategoryOptions, useDeleteVendor, useVendors } from "@/hooks/useVendors";
import { useTrees } from "@/hooks/useTrees";
import { can } from "@/lib/permissions";
import { fmtDate, fmtPeriod, localISO, todayISO } from "@/lib/format";
import { fmtCurrency, fmtTotals, sumTotals, addTotals, emptyTotals, totalsIsZero, type Totals, type Currency } from "@/lib/currency";
import { errorMessage } from "@/lib/errors";
import { C, tint } from "@/lib/tokens";
import { EmptyState, FilterChip, PrimaryButton, PayBadge, inputCls, inputStyle } from "@/components/ui/primitives";
import { SkeletonList } from "@/components/ui/Skeleton";
import { RowMenu } from "@/components/ui/RowMenu";
import { SummaryStrip } from "@/components/ui/SummaryStrip";
import { SortMenu, type SortValue } from "@/components/ui/SortMenu";
import { SheetModal } from "@/components/ui/SheetModal";
import { ExpenseForm } from "@/components/expenses/ExpenseForm";
import { ExpenseDetailSheet } from "@/components/expenses/ExpenseDetailSheet";
import { CategoryManager } from "@/components/expenses/CategoryManager";
import { VendorForm } from "@/components/expenses/VendorForm";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import type { Expense, FarmSettings, Role, Vendor } from "@/types/domain";

type SortKey = "recent" | "amount" | "category";
const SORT_OPTIONS: { key: SortKey; label: string; defaultDir?: "asc" | "desc" }[] = [
  { key: "recent", label: "កាលបរិច្ឆេទ", defaultDir: "desc" },
  { key: "amount", label: "ចំនួនទឹកប្រាក់", defaultDir: "desc" },
  { key: "category", label: "ប្រភេទ", defaultDir: "asc" },
];
type SettleSortKey = "date" | "amount";
const SETTLE_SORT_OPTIONS: { key: SettleSortKey; label: string; defaultDir?: "asc" | "desc" }[] = [
  { key: "date", label: "កាលបរិច្ឆេទ", defaultDir: "asc" },   // oldest-first by default — natural payment priority
  { key: "amount", label: "ចំនួនទឹកប្រាក់", defaultDir: "desc" },
];
type StatusFilter = "all" | "paid" | "unpaid";
type SubTab = "list" | "settle" | "vendors";

/** Filter key for expenses with no vendor attached. */
const NO_VENDOR = "__none__";
const vendorKey = (e: Expense) => e.vendorId || NO_VENDOR;
const monthLabel = (ym: string) => new Date(`${ym}-01T00:00:00`).toLocaleDateString("km", { year: "numeric", month: "long" });

/** ៛ and $ on their own lines. */
function MoneyLines({ t }: { t: Totals }) {
  const lines = [Math.abs(t.KHR) >= 0.5 || Math.abs(t.USD) < 0.005 ? fmtCurrency(t.KHR, "KHR") : "", Math.abs(t.USD) >= 0.005 ? fmtCurrency(t.USD, "USD") : ""].filter(Boolean);
  return <>{lines.map((l) => <div key={l}>{l}</div>)}</>;
}

function FilterGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div className="text-[0.6875rem] mb-1.5" style={{ color: C.inkSoft }}>{label}</div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function ExpensesPage({ role, farm }: { role: Role; farm: FarmSettings }) {
  const confirm = useConfirm();
  const toast = useToast();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const enabled = !!profile?.farmId;
  const expensesQ = useExpenses(enabled);
  const treesQ = useTrees(enabled);
  const vendorsQ = useVendors(enabled);
  const cats = useCategoryOptions(enabled);
  const createM = useCreateExpense();
  const updateM = useUpdateExpense();
  const deleteM = useDeleteExpense();
  const settleM = useSettleExpenses();
  const deleteVendorM = useDeleteVendor();

  const desktop = useIsDesktop();
  const wide = useIsWide();
  const [params, setParams] = useSearchParams();
  const [sub, setSub] = useSessionState<SubTab>("exp:sub", params.get("tab") === "settle" ? "settle" : "list");
  // A link like /expenses?tab=settle (from the home page) wins over the remembered tab.
  const tabParam = params.get("tab");
  useEffect(() => { if (tabParam === "settle" || tabParam === "list") setSub(tabParam); }, [tabParam, setSub]);
  const [search, setSearch] = useSessionState("exp:search", "");
  const [catFilter, setCatFilter] = useSessionState<Set<string>>("exp:cat", () => new Set());
  const [vendorFilter, setVendorFilter] = useSessionState<Set<string>>("exp:vendor", () => new Set());
  const [monthFilter, setMonthFilter] = useSessionState("exp:month", ""); // "" = all time, else "YYYY-MM"
  // Budget follows the month filter; with "all time" it shows this month.
  const budget = useMemo(
    () => budgetStatus(cats.defs, expensesQ.data ?? [], monthFilter || ymOf(localISO(new Date()))),
    [cats.defs, expensesQ.data, monthFilter],
  );
  const [statusFilter, setStatusFilter] = useSessionState<StatusFilter>("exp:status", "all");
  const [sort, setSort] = useSessionState<SortValue<SortKey>>("exp:sort", { key: "recent", dir: "desc" });
  const [settleCatFilter, setSettleCatFilter] = useSessionState<Set<string>>("exp:scat", () => new Set());
  const [settleVendor, setSettleVendor] = useSessionState<string>("exp:svendor", ""); // "" = all vendors
  const [settleSort, setSettleSort] = useSessionState<SortValue<SettleSortKey>>("exp:ssort", { key: "date", dir: "asc" });
  const [modal, setModal] = useState<{ mode: "add" | "edit"; expense?: Expense } | null>(null);
  const [detailExpense, setDetailExpense] = useState<Expense | null>(null);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [confirmSettle, setConfirmSettle] = useState(false);
  const [busy, setBusy] = useState(false);
  const [filtering, setFiltering] = useState(false);
  const [budgetOpen, setBudgetOpen] = useSessionState("exp:budget", false);
  const [reviewing, setReviewing] = useState(false);
  const [managingCats, setManagingCats] = useState(false);
  const [editingBudget, setEditingBudget] = useState(false);
  const [vendorModal, setVendorModal] = useState<{ vendor?: Vendor } | null>(null);
  const [vendorSearch, setVendorSearch] = useSessionState("exp:vsearch", "");
  // After settling: one receipt per vendor among the items just paid.
  // Kept while visiting the stamp or receipt page, so the other depots
  // are still listed on the way back.
  const [justSettled, setJustSettled] = useSessionState<{ date: string; groups: { key: string; name: string; ids: string[]; total: Totals }[] } | null>("exp:settled", null);
  const stampsQ = usePaidStamps(can(role, "editExpense"));
  const stamps = stampsQ.data ?? [];
  const [currencyFilter, setCurrencyFilter] = useSessionState<Currency | "">("exp:cur", "");

  // /expenses?new=1 (the ＋ menu) opens the new-expense form.
  const wantsNew = params.get("new") === "1";
  useEffect(() => {
    if (!wantsNew) return;
    if (can(role, "addExpense")) setModal({ mode: "add" });
    setParams((p) => { p.delete("new"); return p; }, { replace: true });
  }, [wantsNew, role, setParams]);

  const expenses = useMemo(() => expensesQ.data ?? [], [expensesQ.data]);
  const trees = treesQ.data ?? [];
  const vendors = useMemo(() => vendorsQ.data ?? [], [vendorsQ.data]);
  const vendorById = useMemo(() => new Map(vendors.map((v) => [v.id, v])), [vendors]);
  const vendorName = (e: Expense) => (e.vendorId && vendorById.get(e.vendorId)?.name) || e.vendor || "";
  const catLabel = cats.label;

  const vendorOptions = useMemo(
    () => [...vendors.map((v) => ({ key: v.id, label: v.name })), { key: NO_VENDOR, label: "គ្មានអ្នកលក់/ដេប៉ូ" }],
    [vendors]
  );

  const canReview = can(role, "editExpense");
  const pairs = useMemo(() => (canReview ? duplicatePairs(expenses) : []), [canReview, expenses]);

  const unpaid = useMemo(() => expenses.filter((e) => !e.paid), [expenses]);

  // Outstanding debt grouped per vendor/depot — biggest first.
  const debtByVendor = useMemo(() => {
    const map = new Map<string, { key: string; name: string; total: Totals; sortKhr: number; count: number; oldest: string }>();
    for (const e of unpaid) {
      const key = vendorKey(e);
      const cur = map.get(key) ?? { key, name: key === NO_VENDOR ? "គ្មានអ្នកលក់/ដេប៉ូ" : vendorName(e) || "—", total: emptyTotals(), sortKhr: 0, count: 0, oldest: e.date };
      addTotals(cur.total, e.amount, e.currency); cur.sortKhr += e.amountKhr; cur.count += 1;
      if (e.date < cur.oldest) cur.oldest = e.date;
      map.set(key, cur);
    }
    return [...map.values()].sort((a, b) => b.sortKhr - a.sortKhr);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unpaid, vendorById]);

  const visibleUnpaid = useMemo(() => {
    let list = settleCatFilter.size === 0 ? unpaid : unpaid.filter((e) => settleCatFilter.has(e.category));
    if (settleVendor) list = list.filter((e) => vendorKey(e) === settleVendor);
    list = [...list];
    const dirMul = settleSort.dir === "asc" ? 1 : -1;
    if (settleSort.key === "date") list.sort((a, b) => a.date.localeCompare(b.date) * dirMul);
    else list.sort((a, b) => (a.amountKhr - b.amountKhr) * dirMul);
    return list;
  }, [unpaid, settleCatFilter, settleVendor, settleSort]);
  const totalDebt = sumTotals(unpaid);

  const sorted = useMemo(() => {
    let list = catFilter.size === 0 ? expenses : expenses.filter((e) => catFilter.has(e.category));
    if (vendorFilter.size > 0) list = list.filter((e) => vendorFilter.has(vendorKey(e)));
    if (statusFilter !== "all") list = list.filter((e) => (statusFilter === "paid" ? e.paid : !e.paid));
    if (currencyFilter) list = list.filter((e) => e.currency === currencyFilter);
    if (monthFilter) list = list.filter((e) => e.date.startsWith(monthFilter));
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((e) =>
        [e.invoiceNo, e.note, vendorName(e), catLabel(e.category), String(e.amount)]
          .some((f) => (f ?? "").toLowerCase().includes(q)));
    }
    list = [...list];
    const dirMul = sort.dir === "asc" ? 1 : -1;
    if (sort.key === "recent") list.sort((a, b) => a.date.localeCompare(b.date) * dirMul);
    else if (sort.key === "amount") list.sort((a, b) => (a.amountKhr - b.amountKhr) * dirMul);
    else if (sort.key === "category") list.sort((a, b) => catLabel(a.category).localeCompare(catLabel(b.category)) * dirMul);
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expenses, catFilter, vendorFilter, statusFilter, currencyFilter, monthFilter, sort, search, vendorById, catLabel]);

  // Per-vendor totals for the vendors tab.
  const vendorStats = useMemo(() => {
    const map = new Map<string, { spent: Totals; debt: Totals; debtKhr: number; count: number; debtCount: number }>();
    for (const e of expenses) {
      if (!e.vendorId) continue;
      const s = map.get(e.vendorId) ?? { spent: emptyTotals(), debt: emptyTotals(), debtKhr: 0, count: 0, debtCount: 0 };
      addTotals(s.spent, e.amount, e.currency); s.count += 1;
      if (!e.paid) { addTotals(s.debt, e.amount, e.currency); s.debtKhr += e.amountKhr; s.debtCount += 1; }
      map.set(e.vendorId, s);
    }
    return map;
  }, [expenses]);
  const shownVendors = useMemo(() => {
    const q = vendorSearch.trim().toLowerCase();
    const list = q ? vendors.filter((v) => [v.name, v.phone, v.address].some((f) => (f ?? "").toLowerCase().includes(q))) : vendors;
    return [...list].sort((a, b) => (vendorStats.get(b.id)?.debtKhr ?? 0) - (vendorStats.get(a.id)?.debtKhr ?? 0) || a.name.localeCompare(b.name));
  }, [vendors, vendorSearch, vendorStats]);

  // Months that actually have expenses (newest first) — plus the current
  // month, so "this month" is always one tap away.
  const monthOptions = useMemo(() => {
    const set = new Set(expenses.map((e) => e.date.slice(0, 7)));
    set.add(todayISO().slice(0, 7));
    if (monthFilter) set.add(monthFilter);
    return [...set].sort().reverse();
  }, [expenses, monthFilter]);

  const total = sumTotals(sorted);
  const selectedIds = Object.keys(selected).filter((id) => selected[id]);
  const selectedTotal = sumTotals(unpaid.filter((e) => selected[e.id]));
  const anyListFilter = catFilter.size > 0 || vendorFilter.size > 0 || statusFilter !== "all" || !!currencyFilter || !!monthFilter || !!search.trim();

  const filterSummary = [
    statusFilter === "paid" ? "បង់រួច" : statusFilter === "unpaid" ? "ជំពាក់" : "",
    currencyFilter === "KHR" ? "៛ រៀល" : currencyFilter === "USD" ? "$ ដុល្លារ" : "",
    monthFilter ? monthLabel(monthFilter) : "",
    [...catFilter].map(catLabel).join(", "),
    [...vendorFilter].map((id) => vendorOptions.find((o) => o.key === id)?.label ?? "—").join(", "),
  ].filter(Boolean);
  const filterCount = filterSummary.length;
  const clearFilters = () => { setMonthFilter(""); setCatFilter(new Set()); setVendorFilter(new Set()); setStatusFilter("all"); setCurrencyFilter(""); };
  const budgetOver = budget.rows.filter((r) => r.state === "over").length;

  const openReceipt = (vendor: string, opts: { mode: "paid" | "statement"; date?: string; ids?: string[] }) => {
    const q = new URLSearchParams({ vendor, mode: opts.mode });
    if (opts.date) q.set("date", opts.date);
    if (opts.ids?.length) q.set("ids", opts.ids.join(","));
    navigate(`/vendor-receipt?${q.toString()}`);
  };

  const stampExpenses = (ids: string[]) => navigate(`/paid-stamp?expenses=${ids.join(",")}`);
  const showStamped = (id: string) => {
    const s = stampOf(stamps, id);
    if (s) navigate(`/paid-stamp?tab=history&stamp=${s.id}&photo=${s.photo}`);
  };

  const showVendorDebts = (vendorId: string) => {
    setSettleVendor(vendorId);
    setSelected({});
    setSub("settle");
    setDetailExpense(null);
  };

  const settleSelected = async () => {
    setBusy(true);
    try {
      const paidDate = todayISO();
      const paidItems = unpaid.filter((e) => selected[e.id]);
      await settleM.mutateAsync({ ids: selectedIds, paidDate });
      const groups = new Map<string, { key: string; name: string; ids: string[]; total: Totals }>();
      for (const e of paidItems) {
        const key = vendorKey(e);
        const g = groups.get(key) ?? { key, name: key === NO_VENDOR ? "គ្មានអ្នកលក់/ដេប៉ូ" : vendorName(e) || "—", ids: [], total: emptyTotals() };
        g.ids.push(e.id); addTotals(g.total, e.amount, e.currency);
        groups.set(key, g);
      }
      setJustSettled({ date: paidDate, groups: [...groups.values()] });
      setSelected({});
      setConfirmSettle(false);
    } catch (err) {
      toast.error("ទូទាត់មិនបានជោគជ័យ៖ " + errorMessage(err));
    } finally { setBusy(false); }
  };

  const removeExpense = async (e: Expense) => {
    if (await confirm({ title: "លុបកំណត់ត្រាចំណាយ?", message: `លុបចំណាយ "${catLabel(e.category)}" ${fmtCurrency(e.amount, e.currency)} ចេញពីប្រព័ន្ធ? សកម្មភាពនេះមិនអាចត្រឡប់វិញបានទេ។`, confirmLabel: "លុប", danger: true })) {
      deleteM.mutate(e.id, { onError: (err) => toast.error("លុបមិនបាន៖ " + errorMessage(err)) });
      return true;
    }
    return false;
  };

  const removeVendor = async (v: Vendor) => {
    const used = vendorStats.get(v.id)?.count ?? 0;
    const ok = await confirm({
      title: "លុបអ្នកលក់/ដេប៉ូ?",
      message: used > 0
        ? `"${v.name}" មាន ${used} ចំណាយភ្ជាប់។ ចំណាយទាំងនោះនឹងមិនត្រូវលុបទេ តែនឹងលែងភ្ជាប់ទៅអ្នកលក់នេះ (ឈ្មោះនៅតែបង្ហាញជាអក្សរ)។`
        : `លុប "${v.name}" ចេញពីបញ្ជី?`,
      confirmLabel: "លុប", danger: true,
    });
    if (!ok) return;
    try { await deleteVendorM.mutateAsync(v.id); toast.success("បានលុប"); }
    catch (err) { toast.error("លុបមិនបាន៖ " + errorMessage(err)); }
  };

  // On a wide screen the record opens beside the table, so the next one is a tap away.
  const docked = desktop && sub === "list" && !reviewing && !!detailExpense;

  const tabBtn = (key: SubTab, label: string) => (
    <button onClick={() => { setSub(key); setDetailExpense(null); }} className="flex-1 rounded-lg min-h-11 text-[0.6875rem] font-semibold" style={{ background: sub === key ? C.card : "transparent", color: sub === key ? C.green : C.inkSoft }}>{label}</button>
  );

  return (
    <div className={`pt-1 pb-4 ${docked ? "beside-panel" : ""}`}>
      {/* Beside the open record the buttons step aside, so the table keeps its place. */}
      <div className="lg:flex lg:flex-row-reverse lg:gap-3 lg:mb-3">
      <div className={`gap-2 mb-3 lg:mb-0 lg:shrink-0 ${docked ? "hidden" : "flex"}`}>
        {can(role, "addExpense") && (
          <button onClick={() => setModal({ mode: "add" })} className="flex-1 min-h-12 flex items-center justify-center gap-2 rounded-2xl text-sm font-bold lg:flex-none lg:px-6" style={{ background: "var(--grad-primary)", color: "#fff", boxShadow: "var(--shadow-float)" }}>
            <Plus size={18} strokeWidth={2.5} /> ចំណាយថ្មី
          </button>
        )}
        <RowMenu title="ឧបករណ៍ចំណាយ" trigger={{ className: "shrink-0 min-h-12 flex items-center justify-center gap-1.5 rounded-2xl px-4 text-xs font-semibold", style: { background: C.card, border: `1px solid ${C.line}`, color: C.green }, children: <><MoreHorizontal size={17} /> ឧបករណ៍</> }} actions={[
          can(role, "viewReports") && { label: "តារាងសម្រាប់ព្រីន / CSV", icon: FileText, onClick: () => navigate("/expense-report") },
          can(role, "addExpense") && { label: "បោះត្រា «ទូទាត់រួច»", icon: Stamp, onClick: () => navigate("/paid-stamp") },
          canReview && { label: `ពិនិត្យចំណាយស្ទួន${pairs.length ? ` (${pairs.length})` : ""}`, icon: Copy, onClick: () => setReviewing(true) },
          can(role, "editExpense") && { label: "ថវិកាប្រចាំខែ", icon: Target, onClick: () => setEditingBudget(true) },
          can(role, "editExpense") && { label: "កែប្រភេទចំណាយ", icon: Settings2, onClick: () => setManagingCats(true) },
        ]} />
      </div>

      <SummaryStrip className="mb-3 lg:mb-0 lg:flex-1" items={[
        { label: anyListFilter ? "ចំណាយ (តាមតម្រង)" : "ចំណាយសរុប", value: <MoneyLines t={total} />, color: C.green, sub: monthFilter ? `${monthLabel(monthFilter)} · ${sorted.length} ធាតុ` : `${sorted.length} ធាតុ` },
        { label: "នៅជំពាក់", value: <MoneyLines t={totalDebt} />, color: unpaid.length ? C.owed : C.paid, sub: `${unpaid.length} ធាតុ · ${debtByVendor.length} ដេប៉ូ`, onClick: () => { setSettleVendor(""); setSub("settle"); setDetailExpense(null); } },
      ]} />
      </div>

      <div className="flex rounded-xl p-1 mb-3" style={{ background: C.bgAlt }}>
        {tabBtn("list", "ចំណាយទាំងអស់")}
        {tabBtn("settle", `ទូទាត់ជំពាក់${unpaid.length > 0 ? ` (${unpaid.length})` : ""}`)}
        {tabBtn("vendors", "អ្នកលក់/ដេប៉ូ")}
      </div>

      {sub === "list" && (
        <>
          <div className="flex gap-2 mb-2">
            <div className="relative flex-1 min-w-0">
              <Search size={14} color={C.inkSoft} className="absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} aria-label="ស្វែងរកចំណាយ" placeholder="វិក្កយបត្រ, ដេប៉ូ, ចំណាំ..." className={inputCls} style={{ ...inputStyle, paddingLeft: 34, paddingRight: 36 }} />
              {search && <button aria-label="សម្អាតពាក្យស្វែងរក" onClick={() => setSearch("")} className="absolute right-0 top-0 h-full w-11 flex items-center justify-center"><X size={15} color={C.inkSoft} /></button>}
            </div>
            <button onClick={() => setFiltering(true)} className="shrink-0 min-h-11 flex items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold" style={{ background: filterCount ? tint(C.greenMid, 12) : C.card, border: `1px solid ${filterCount ? C.greenMid : C.line}`, color: filterCount ? C.greenMid : C.ink }}>
              <SlidersHorizontal size={15} /> តម្រង{filterCount > 0 && ` (${filterCount})`}
            </button>
          </div>
          {filterCount > 0 && (
            <div className="flex items-center gap-2 mb-2 text-[0.6875rem]" style={{ color: C.inkSoft }}>
              <span className="flex-1 min-w-0 truncate">{filterSummary.join(" · ")}</span>
              <button onClick={clearFilters} className="shrink-0 min-h-10 px-2 font-semibold" style={{ color: C.red }}>សម្អាត</button>
            </div>
          )}
          {pairs.length > 0 && (
            <button onClick={() => setReviewing(true)} className="w-full flex items-center gap-2 min-h-11 px-3.5 mb-2 rounded-xl text-left text-[0.6875rem] font-semibold" style={{ background: tint(C.goldDeep, 12), border: `1px solid ${tint(C.goldDeep, 35)}`, color: C.ink }}>
              <Copy size={15} color={C.goldDeep} className="shrink-0" />
              <span className="flex-1">សង្ស័យកត់ស្ទួន {pairs.length} គូ — ចុចដើម្បីពិនិត្យ</span>
              <ChevronRight size={15} color={C.inkSoft} className="shrink-0" />
            </button>
          )}
          {budget.rows.length > 0 && (
            <details className="mb-2 group" open={budgetOpen} onToggle={(e) => setBudgetOpen(e.currentTarget.open)}>
              <summary className="flex items-center gap-2 min-h-11 px-3.5 rounded-xl cursor-pointer text-[0.6875rem] list-none [&::-webkit-details-marker]:hidden" style={{ background: C.card, border: `1px solid ${budgetOver ? tint(C.red, 35) : C.line}`, color: C.ink }}>
                <Target size={15} color={budgetOver ? C.red : C.greenMid} className="shrink-0" />
                <span className="flex-1 min-w-0 truncate">ថវិកា៖ ប្រើ <b>{Math.round((budget.totalSpent / (budget.totalBudget || 1)) * 100)}%</b>{budgetOver > 0 && <span style={{ color: C.red }}> · លើស {budgetOver} ប្រភេទ</span>}</span>
                <ChevronRight size={15} color={C.inkSoft} className="shrink-0 transition-transform group-open:rotate-90" />
              </summary>
              <div className="mt-2"><BudgetOverview status={budget} onEdit={can(role, "editExpense") ? () => setEditingBudget(true) : undefined} /></div>
            </details>
          )}

          {expensesQ.isPending ? (
            <SkeletonList count={5} />
          ) : sorted.length === 0 ? (
            <EmptyState icon={Wallet} title={anyListFilter ? "រកមិនឃើញចំណាយតាមតម្រងនេះ" : "មិនទាន់មានកំណត់ត្រាចំណាយ"} hint={anyListFilter ? "សាកល្បងសម្អាតតម្រង" : "បន្ថែមចំណាយពីការដាំរហូតដល់លក់"} />
          ) : wide ? (
            <DataTable rows={sorted} onOpen={setDetailExpense} activeId={docked ? detailExpense?.id : undefined} columns={([
              { key: "date", label: "ថ្ងៃទី", className: "whitespace-nowrap", cell: (e) => (e.periodStart ? `សរុប ${fmtPeriod(e.periodStart, e.periodEnd)}` : fmtDate(e.date)) },
              { key: "cat", label: "ប្រភេទ", className: "whitespace-nowrap", cell: (e) => <b className="font-semibold">{catLabel(e.category)}</b> },
              { key: "vendor", label: "អ្នកលក់/ដេប៉ូ", className: docked ? "w-full max-w-0 truncate" : "whitespace-nowrap max-[1099px]:w-full max-[1099px]:max-w-0 max-[1099px]:min-w-24 max-[1099px]:truncate", cell: (e) => vendorName(e) || "—" },
              { key: "inv", label: "វិក្កយបត្រ", className: "whitespace-nowrap", cell: (e) => <span className="inline-flex items-center gap-1">{e.invoiceNo || "—"}{e.receiptUrl && <FileText size={12} color={C.inkSoft} aria-label="មានរូប" className="shrink-0" />}{receiptsOf(e).length > 1 && <span className="text-[0.6875rem]" style={{ color: C.inkSoft }}>{receiptsOf(e).length}</span>}</span> },
              // Takes only the width the other columns leave over; no room for it on an upright tablet.
              { key: "note", label: "ចំណាំ", className: "w-full max-w-0 min-w-28 truncate max-[1099px]:hidden", cell: (e) => <span title={e.note ?? undefined} style={{ color: C.inkSoft }}>{e.note}</span> },
              { key: "status", label: "ស្ថានភាព", className: "whitespace-nowrap", cell: (e) => <PayBadge paid={e.paid} /> },
              { key: "amount", label: "ចំនួន", right: true, className: "whitespace-nowrap", cell: (e) => <b className="text-sm" style={{ color: e.paid ? C.paid : C.owed }}>{fmtCurrency(e.amount, e.currency)}</b> },
            ] as Column<Expense>[]).filter((c) => !docked || !["inv", "note", "status"].includes(c.key))} />
          ) : (
            <div className="space-y-2">
              {sorted.map((e) => {
                const vn = vendorName(e);
                return (
                  <div key={e.id} role="button" tabIndex={0} onClick={() => setDetailExpense(e)} onKeyDown={(ev) => { if (ev.key === "Enter") setDetailExpense(e); }} className="w-full flex items-center gap-3 rounded-2xl p-3 text-left cursor-pointer" style={{ background: C.card, border: `1px solid ${e.paid ? C.line : tint(C.owed, 35)}` }}>
                    <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ background: tint(e.paid ? C.paid : C.owed, 12) }}><Receipt size={15} color={e.paid ? C.paid : C.owed} /></div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold flex flex-wrap items-center gap-x-1.5 gap-y-0.5" style={{ color: C.ink }}>
                        <span className="max-w-full truncate">{catLabel(e.category)}</span>
                        <PayBadge paid={e.paid} />
                      </div>
                      <div className="text-[0.65625rem] flex items-start gap-1 min-w-0" style={{ color: C.inkSoft }}>
                        <span className="line-clamp-2 break-words">
                          {e.periodStart ? `សរុប ${fmtPeriod(e.periodStart, e.periodEnd)}` : fmtDate(e.date)}{vn ? ` · ${vn}` : ""}{e.invoiceNo ? ` · #${e.invoiceNo}` : ""}{e.note ? ` · ${e.note}` : ""}
                        </span>
                        {e.receiptUrl && <FileText size={11} className="shrink-0" />}{receiptsOf(e).length > 1 && receiptsOf(e).length}
                      </div>
                    </div>
                    <div className="text-sm font-bold shrink-0" style={{ color: e.paid ? C.paid : C.owed }}>{fmtCurrency(e.amount, e.currency)}</div>
                    <ChevronRight size={16} color={C.inkSoft} className="shrink-0 -ml-1" />
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {sub === "settle" && (
        expensesQ.isPending ? (
          <SkeletonList count={4} avatar={false} />
        ) : unpaid.length === 0 ? (
          <EmptyState icon={Check} title="គ្មានចំណាយជំពាក់ទេ" hint="ចំណាយទាំងអស់ត្រូវបានទូទាត់រួច" />
        ) : (
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_18rem] lg:grid-rows-[auto_1fr] lg:gap-x-4">
            {/* Debt per vendor/depot — tap one to settle just that depot.
                Beside the list on wide screens, above it on phones. */}
            <div className="lg:col-start-2 lg:row-start-1">
            <div className="text-[0.6875rem] font-semibold mb-1.5" style={{ color: C.inkSoft }}>ជំពាក់តាមដេប៉ូ</div>
            <div className="flex gap-2 overflow-x-auto pb-1 mb-3 lg:flex-col">
              <button onClick={() => { setSettleVendor(""); setSelected({}); }} className="shrink-0 rounded-xl px-3 py-2 text-left" style={{ background: settleVendor === "" ? tint(C.goldDeep, 14) : C.card, border: `1.5px solid ${settleVendor === "" ? C.goldDeep : C.line}` }}>
                <div className="text-[0.6875rem] font-semibold" style={{ color: C.ink }}>ទាំងអស់</div>
                <div className="text-xs font-bold" style={{ color: C.owed }}>{fmtTotals(totalDebt)}</div>
                <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>{unpaid.length} ធាតុ</div>
              </button>
              {debtByVendor.map((d) => {
                const on = settleVendor === d.key;
                return (
                  <button key={d.key} onClick={() => { setSettleVendor(on ? "" : d.key); setSelected({}); }} className="shrink-0 rounded-xl px-3 py-2 text-left max-w-[170px] lg:max-w-none" style={{ background: on ? tint(C.goldDeep, 14) : C.card, border: `1.5px solid ${on ? C.goldDeep : C.line}` }}>
                    <div className="text-[0.6875rem] font-semibold truncate" style={{ color: C.ink }}>{d.name}</div>
                    <div className="text-xs font-bold" style={{ color: C.goldDeep }}>{fmtTotals(d.total)}</div>
                    <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>{d.count} ធាតុ · ចាប់ពី {fmtDate(d.oldest)}</div>
                  </button>
                );
              })}
            </div>
            </div>
            <div className="lg:col-start-1 lg:row-start-1 lg:row-span-2 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <MultiSelectFilter label="ប្រភេទ" options={cats.options} selected={settleCatFilter} onChange={setSettleCatFilter} />
              <SortMenu value={settleSort} options={SETTLE_SORT_OPTIONS} onChange={setSettleSort} />
              {settleVendor && (
                <button onClick={() => openReceipt(settleVendor, { mode: "statement" })} className="ml-auto flex items-center gap-1 rounded-xl px-3 py-2 text-[0.6875rem] font-semibold shrink-0" style={{ background: C.card, border: `1px solid ${C.line}`, color: C.greenMid }}>
                  <Printer size={12} /> ព្រីនបំណុល
                </button>
              )}
            </div>
            <div className="rounded-xl p-2.5 text-[0.65625rem] mb-3" style={{ background: tint(C.blue, 8), color: C.brown }}>
              ជ្រើសរើសតែធាតុដែលចង់បង់ឥឡូវ — ទុកអ្វីមិនទាន់ត្រៀម សម្រាប់បង់នៅពេលក្រោយវិញបាន
            </div>
            <div className="flex items-center justify-between mb-2">
              <button onClick={() => setSelected(visibleUnpaid.length > 0 && visibleUnpaid.every((e) => selected[e.id]) ? {} : Object.fromEntries(visibleUnpaid.map((e) => [e.id, true])))} className="min-h-11 pr-3 text-xs font-semibold" style={{ color: C.greenMid }}>
                {visibleUnpaid.length > 0 && visibleUnpaid.every((e) => selected[e.id]) ? "ដកការជ្រើសទាំងអស់" : "ជ្រើសទាំងអស់ដែលបង្ហាញ"}
              </button>
              <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>ជ្រើស {selectedIds.length}/{visibleUnpaid.length}</div>
            </div>
            <div className="space-y-2 mb-3">
              {visibleUnpaid.map((e) => {
                const on = !!selected[e.id];
                const vn = vendorName(e);
                return (
                  <button key={e.id} onClick={() => setSelected((s) => ({ ...s, [e.id]: !on }))} className="w-full flex items-center gap-3 rounded-2xl p-3 text-left" style={{ background: C.card, border: `1.5px solid ${on ? C.green : C.line}` }}>
                    <div className="w-5 h-5 rounded-md flex items-center justify-center shrink-0" style={{ background: on ? C.green : C.bgAlt, border: `1px solid ${on ? C.green : C.line}` }}>
                      {on && <Check size={13} color={C.onAccent} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold truncate" style={{ color: C.ink }}>{catLabel(e.category)}</div>
                      <div className="text-[0.65625rem] line-clamp-2 break-words" style={{ color: C.inkSoft }}>{fmtDate(e.date)}{vn ? ` · ${vn}` : ""}{e.invoiceNo ? ` · #${e.invoiceNo}` : ""}{e.note ? ` · ${e.note}` : ""}</div>
                      {e.dueDate && <div className="text-[0.65625rem] font-semibold" style={{ color: dueColor(dueState(e.dueDate)) }}>{dueLabel(e.dueDate)} ({fmtDate(e.dueDate)})</div>}
                    </div>
                    <div className="text-sm font-bold shrink-0" style={{ color: C.goldDeep }}>{fmtCurrency(e.amount, e.currency)}</div>
                  </button>
                );
              })}
              {visibleUnpaid.length === 0 && <div className="text-[0.6875rem] text-center py-6" style={{ color: C.inkSoft }}>គ្មានធាតុជំពាក់តាមតម្រងនេះទេ</div>}
            </div>
            </div>
            {(desktop || selectedIds.length > 0) && (
            <div className="lg:col-start-2 lg:row-start-2 lg:self-start lg:top-4 sticky bottom-[calc(6rem+env(safe-area-inset-bottom))] lg:bottom-auto short:bottom-2 rounded-2xl p-3 short:p-2 short:pl-4 short:flex short:items-center short:gap-4" style={{ background: C.card, border: `1px solid ${C.line}`, boxShadow: "var(--shadow-float)" }}>
              <div className="flex items-center justify-between mb-2 short:mb-0 short:gap-3 short:shrink-0">
                <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>សរុបត្រូវទូទាត់</div>
                <div className="text-base font-bold" style={{ color: C.green }}>{fmtTotals(selectedTotal)}</div>
              </div>
              <PrimaryButton full disabled={!selectedIds.length} onClick={() => setConfirmSettle(true)}>{selectedIds.length ? `ទូទាត់ ${selectedIds.length} ធាតុ` : "ជ្រើសចំណាយដែលចង់បង់"}</PrimaryButton>
            </div>
            )}
          </div>
        )
      )}

      {sub === "vendors" && (
        <>
          <div className="flex items-center gap-2 mb-3">
            <div className="relative flex-1">
              <Search size={14} color={C.inkSoft} className="absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={vendorSearch} onChange={(e) => setVendorSearch(e.target.value)} placeholder="ស្វែងរកដេប៉ូ..." className={inputCls} style={{ ...inputStyle, paddingLeft: 34 }} />
            </div>
            {can(role, "addExpense") && <button onClick={() => setVendorModal({})} className="shrink-0 flex items-center gap-1 rounded-xl px-4 min-h-11 text-xs font-semibold" style={{ background: "var(--grad-primary)", color: "#fff" }}><Plus size={13} /> ដេប៉ូថ្មី</button>}
          </div>
          {vendorsQ.isPending ? (
            <SkeletonList count={4} />
          ) : shownVendors.length === 0 ? (
            <EmptyState icon={Store} title="មិនទាន់មានអ្នកលក់/ដេប៉ូ" hint="បន្ថែមហាង ឬដេប៉ូដែលអ្នកទិញឥវ៉ាន់ ដើម្បីតាមដានការជំពាក់តាមកន្លែងនីមួយៗ" />
          ) : (
            <div className="grid gap-2 tablet:grid-cols-2 tablet:gap-3">
              {shownVendors.map((v) => {
                const st = vendorStats.get(v.id);
                return (
                  <div key={v.id} className="min-w-0 flex flex-col rounded-2xl p-3" style={{ background: C.card, border: `1px solid ${st && !totalsIsZero(st.debt) ? tint(C.owed, 35) : C.line}` }}>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ background: tint(C.greenMid, 12) }}><Store size={15} color={C.greenMid} /></div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold truncate" style={{ color: C.ink }}>{v.name}</div>
                        <div className="text-[0.65625rem] truncate" style={{ color: C.inkSoft }}>
                          {v.phone ? <a href={`tel:${v.phone}`} className="inline-flex items-center gap-0.5" style={{ color: C.greenMid }}><Phone size={10} /> {v.phone}</a> : null}
                          {v.phone && v.address ? " · " : ""}{v.address ?? ""}
                          {!v.phone && !v.address ? `${st?.count ?? 0} ចំណាយ` : ""}
                        </div>
                      </div>
                      <RowMenu title={v.name} actions={[
                        can(role, "editExpense") && { label: "កែសម្រួល", icon: Pencil, onClick: () => setVendorModal({ vendor: v }) },
                        can(role, "deleteExpense") && { label: "លុប", icon: Trash2, danger: true, onClick: () => removeVendor(v) },
                      ]} />
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-2.5">
                      <div className="rounded-xl px-2.5 py-1.5" style={{ background: C.bgAlt }}>
                        <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>ទិញសរុប ({st?.count ?? 0})</div>
                        <div className="text-xs font-bold" style={{ color: C.ink }}>{fmtTotals(st?.spent ?? emptyTotals())}</div>
                      </div>
                      <button disabled={!st || totalsIsZero(st.debt)} onClick={() => showVendorDebts(v.id)} className="rounded-xl px-2.5 py-1.5 text-left flex items-center justify-between disabled:cursor-default" style={{ background: st && !totalsIsZero(st.debt) ? tint(C.owed, 10) : C.bgAlt }}>
                        <div>
                          <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>នៅជំពាក់ ({st?.debtCount ?? 0})</div>
                          <div className="text-xs font-bold" style={{ color: st && !totalsIsZero(st.debt) ? C.owed : C.paid }}>{fmtTotals(st?.debt ?? emptyTotals())}</div>
                        </div>
                        {!!st && !totalsIsZero(st.debt) && <ChevronRight size={14} color={C.owed} />}
                      </button>
                    </div>
                    <div className="flex gap-2 pt-2 mt-auto empty:hidden">
                    {can(role, "addExpense") && (
                      <button onClick={() => navigate(`/paid-stamp?tab=history&vendor=${v.id}`)} className="flex-1 flex items-center justify-center gap-1.5 rounded-xl px-2 min-h-11 text-[0.6875rem] font-semibold" style={{ background: C.bgAlt, color: C.red }}>
                        <Stamp size={13} className="shrink-0" /> វិក្កយបត្របោះត្រា
                      </button>
                    )}
                    {!!st && !totalsIsZero(st.debt) && (
                      <button onClick={() => openReceipt(v.id, { mode: "statement" })} className="flex-1 flex items-center justify-center gap-1.5 rounded-xl px-2 min-h-11 text-[0.6875rem] font-semibold" style={{ background: C.bgAlt, color: C.greenMid }}>
                        <Printer size={13} className="shrink-0" /> ព្រីនបំណុល
                      </button>
                    )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {filtering && (
        <SheetModal title="តម្រង និងការតម្រៀប" onClose={() => setFiltering(false)}>
          <div className="space-y-4 mb-5">
            <FilterGroup label="ស្ថានភាព">
              <FilterChip active={statusFilter === "all"} onClick={() => setStatusFilter("all")} label="ទាំងអស់" />
              <FilterChip active={statusFilter === "unpaid"} onClick={() => setStatusFilter("unpaid")} label="ជំពាក់" color={C.owed} />
              <FilterChip active={statusFilter === "paid"} onClick={() => setStatusFilter("paid")} label="បង់រួច" color={C.paid} />
            </FilterGroup>
            <FilterGroup label="ខែ">
              <select value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} aria-label="ខែ" className={inputCls} style={inputStyle}>
                <option value="">គ្រប់ខែ</option>
                {monthOptions.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
              </select>
            </FilterGroup>
            <FilterGroup label="ប្រភេទ និងដេប៉ូ">
              <MultiSelectFilter label="ប្រភេទ" options={cats.options} selected={catFilter} onChange={setCatFilter} />
              <MultiSelectFilter label="ដេប៉ូ" options={vendorOptions} selected={vendorFilter} onChange={setVendorFilter} />
            </FilterGroup>
            <FilterGroup label="រូបិយប័ណ្ណ">
              <FilterChip active={!currencyFilter} onClick={() => setCurrencyFilter("")} label="ទាំងពីរ" />
              <FilterChip active={currencyFilter === "KHR"} onClick={() => setCurrencyFilter("KHR")} label="៛ រៀល" color={C.blue} />
              <FilterChip active={currencyFilter === "USD"} onClick={() => setCurrencyFilter("USD")} label="$ ដុល្លារ" color={C.blue} />
            </FilterGroup>
            <FilterGroup label="តម្រៀបតាម (ចុចម្តងទៀតដើម្បីបញ្ច្រាស)">
              {SORT_OPTIONS.map((o) => (
                <FilterChip key={o.key} active={sort.key === o.key} label={`${o.label}${sort.key === o.key ? (sort.dir === "asc" ? " ↑" : " ↓") : ""}`}
                  onClick={() => setSort({ key: o.key, dir: sort.key === o.key ? (sort.dir === "asc" ? "desc" : "asc") : o.defaultDir ?? "asc" })} />
              ))}
            </FilterGroup>
          </div>
          <div className="flex gap-2">
            <button onClick={clearFilters} disabled={!filterCount} className="shrink-0 px-6 rounded-xl py-3 text-sm font-semibold disabled:opacity-50" style={{ background: C.bgAlt, color: C.ink }}>សម្អាត</button>
            <PrimaryButton full onClick={() => setFiltering(false)}>បង្ហាញ {sorted.length} ធាតុ</PrimaryButton>
          </div>
        </SheetModal>
      )}

      {reviewing && (
        <DuplicateReview
          pairs={pairs}
          vendorName={vendorName}
          categoryLabel={catLabel}
          onView={setDetailExpense}
          onDelete={can(role, "deleteExpense") ? removeExpense : undefined}
          onDifferent={(a, b) => updateM.mutate({ ...a, dupOk: [...(a.dupOk ?? []), b.id] }, { onError: (err) => toast.error("រក្សាទុកមិនបាន៖ " + errorMessage(err)) })}
          onClose={() => setReviewing(false)}
        />
      )}

      {detailExpense && (
        <ExpenseDetailSheet
          side={docked}
          expense={detailExpense}
          role={role}
          trees={trees}
          vendors={vendors}
          categoryLabel={catLabel}
          onShowVendor={(id) => { setVendorFilter(new Set([id])); setDetailExpense(null); setSub("list"); }}
          stamped={!!stampOf(stamps, detailExpense.id)}
          stampMore={(stampOf(stamps, detailExpense.id)?.count ?? Infinity) < photosOf(detailExpense).length}
          onStamp={can(role, "editExpense") ? () => stampExpenses([detailExpense.id]) : undefined}
          onShowStamped={() => showStamped(detailExpense.id)}
          onPrintReceipt={() => detailExpense.paidDate && openReceipt(vendorKey(detailExpense), { mode: "paid", date: detailExpense.paidDate })}
          onClose={() => setDetailExpense(null)}
          onEdit={() => { setModal({ mode: "edit", expense: detailExpense }); setDetailExpense(null); }}
          onDelete={async () => { if (await removeExpense(detailExpense)) setDetailExpense(null); }}
        />
      )}

      {modal && (
        <ExpenseForm
          initial={modal.expense}
          expenses={expenses}
          budgetCheck={(category, date, amountKhr) => budgetImpact(cats.defs, expenses, category, date, amountKhr, modal.expense?.id)}
          trees={trees}
          vendors={vendors}
          categories={cats.options}
          exchangeRate={farm.exchangeRate}
          onManageCategories={can(role, "editExpense") ? () => setManagingCats(true) : undefined}
          onClose={() => setModal(null)}
          onSubmit={async (e) => {
            if (modal.mode === "add") await createM.mutateAsync(e);
            else await updateM.mutateAsync(e as Expense);
            toast.success(modal.mode === "add" ? (e.paid ? "បានកត់ត្រាចំណាយ — បង់រួច" : `បានកត់ត្រាចំណាយ — ជំពាក់ ${e.vendor ?? ""}`.trim()) : "បានរក្សាទុក");
          }}
        />
      )}

      {editingBudget && <BudgetEditor expenses={expenses} onClose={() => setEditingBudget(false)} />}
      {managingCats && <CategoryManager expenses={expenses} canDelete={can(role, "deleteExpense")} onClose={() => setManagingCats(false)} />}

      {vendorModal && <VendorForm initial={vendorModal.vendor} existing={vendors} onClose={() => setVendorModal(null)} />}

      {justSettled && (
        <SheetModal title="ទូទាត់ជោគជ័យ" onClose={() => setJustSettled(null)}>
          <div className="flex flex-col items-center text-center mb-4">
            <CheckCircle2 size={40} color={C.greenMid} />
            <div className="text-sm font-semibold mt-2" style={{ color: C.ink }}>បានកត់ត្រាការទូទាត់ថ្ងៃ {fmtDate(justSettled.date)}</div>
            <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>បោះត្រាលើវិក្កយបត្រ ហើយផ្ញើទៅដេប៉ូ</div>
          </div>
          <div className="space-y-2 mb-3">
            {justSettled.groups.map((g) => {
              const photos = expenses.filter((e) => g.ids.includes(e.id) && canStamp(e));
              const toStamp = photos.filter((e) => !stampOf(stamps, e.id));
              return (
                <div key={g.key} className="rounded-xl p-3" style={{ background: C.bgAlt }}>
                  <div className="text-xs font-semibold" style={{ color: C.ink }}>{g.name}</div>
                  <div className="text-[0.6875rem] mb-2" style={{ color: C.inkSoft }}>{g.ids.length} ធាតុ · {fmtTotals(g.total)}{photos.length < g.ids.length ? ` · គ្មានរូបសម្រាប់បោះត្រា ${g.ids.length - photos.length}` : ""}</div>
                  <div className="flex gap-2 text-xs font-semibold">
                    {toStamp.length > 0 ? (
                      <button onClick={() => stampExpenses(g.ids.filter((id) => !stampOf(stamps, id)))} className="flex-[1.6] min-h-11 rounded-xl flex items-center justify-center gap-1.5" style={{ background: "var(--grad-primary)", color: "#fff" }}><Stamp size={15} /> បោះត្រា និងផ្ញើ ({toStamp.reduce((n, e) => n + photosOf(e).length, 0)} រូប)</button>
                    ) : photos.length > 0 && (
                      <button onClick={() => showStamped(photos[0].id)} className="flex-[1.6] min-h-11 rounded-xl flex items-center justify-center gap-1.5" style={{ background: tint(C.paid, 14), color: C.paid }}><CheckCircle2 size={15} /> បានបោះត្រា — មើល</button>
                    )}
                    <button onClick={() => openReceipt(g.key, { mode: "paid", date: justSettled.date, ids: g.ids })} className="flex-1 min-h-11 rounded-xl flex items-center justify-center gap-1.5" style={{ background: C.card, color: C.ink }}><Printer size={15} color={C.greenMid} /> បង្កាន់ដៃ</button>
                  </div>
                </div>
              );
            })}
          </div>
          <button onClick={() => setJustSettled(null)} className="w-full rounded-xl py-2.5 text-sm font-semibold" style={{ background: C.bgAlt, color: C.ink }}>បិទ</button>
        </SheetModal>
      )}

      {confirmSettle && (
        <SheetModal title="បញ្ជាក់ការទូទាត់" onClose={() => setConfirmSettle(false)}>
          <div className="text-[0.6875rem] mb-3" style={{ color: C.inkSoft }}>{selectedIds.length} ធាតុ</div>
          <div className="rounded-xl overflow-hidden mb-4" style={{ border: `1px solid ${C.line}` }}>
            {unpaid.filter((e) => selected[e.id]).map((e) => {
              const vn = vendorName(e);
              return (
                <div key={e.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs" style={{ borderBottom: `1px solid ${C.line}` }}>
                  <span className="min-w-0 truncate" style={{ color: C.ink }}>{catLabel(e.category)}{vn ? ` · ${vn}` : ""}{e.invoiceNo ? ` · #${e.invoiceNo}` : ""}</span>
                  <b className="shrink-0" style={{ color: C.green }}>{fmtCurrency(e.amount, e.currency)}</b>
                </div>
              );
            })}
            <div className="flex items-center justify-between px-3 py-2.5" style={{ background: C.bgAlt }}>
              <span className="text-xs font-semibold" style={{ color: C.ink }}>សរុប</span>
              <b className="text-sm" style={{ color: C.green }}>{fmtTotals(selectedTotal)}</b>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setConfirmSettle(false)} className="flex-1 rounded-xl py-2.5 text-sm font-semibold" style={{ background: C.bgAlt, color: C.ink }}>បោះបង់</button>
            <PrimaryButton full onClick={settleSelected} disabled={busy}>{busy ? "កំពុងកត់ត្រា..." : "បញ្ជាក់ទូទាត់"}</PrimaryButton>
          </div>
        </SheetModal>
      )}
    </div>
  );
}
