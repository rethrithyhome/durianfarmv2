import { NONE } from "@/lib/empty";
import { lazy, Suspense, useMemo } from "react";
import { AlertTriangle, ClipboardCheck, HandCoins, History, Pencil, Plus, Receipt, Target, Trash2, Wallet } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useTrees } from "@/hooks/useTrees";
import { useWorkers } from "@/hooks/useWorkers";
import { useEvents, useCareLogs } from "@/hooks/useYield";
import { useExpenses } from "@/hooks/useExpenses";
import { useSales } from "@/hooks/useSales";
import { useWorkLogs, usePayrollPayments } from "@/hooks/usePayroll";
import { useFarmSettings } from "@/hooks/useFarmSettings";
import { useCategoryOptions } from "@/hooks/useVendors";
import { MonthlyProfitCard } from "@/components/home/MonthlyProfitCard";
import { PayrollCard } from "@/components/home/PayrollCard";
import { BudgetOverview } from "@/components/expenses/BudgetOverview";
import { budgetStatus } from "@/lib/budget";
import { ymOf } from "@/lib/profit";
import { DebtRemindersCard } from "@/components/home/DebtRemindersCard";
import { useCustomers } from "@/hooks/useSales";
import { useVendors } from "@/hooks/useVendors";
import { useAuditLogs } from "@/hooks/useAudit";
import { AUDIT_TABLE_LABELS, AUDIT_ACTION_LABELS, type AuditAction } from "@/api/audit";
import { can } from "@/lib/permissions";
import { healthInfo, careInfo } from "@/lib/constants";
import { fmtDate, localISO, thisYear, todayISO } from "@/lib/format";
import { customerDebts, vendorDebts, type DueState } from "@/lib/debt";
import { fmtCurrency } from "@/lib/currency";
import { isDailyWorker } from "@/lib/attendance";
import { payrollSummary } from "@/lib/payroll";
import { C, T, tint } from "@/lib/tokens";
import { SummaryStrip } from "@/components/ui/SummaryStrip";
import { TodayCard, type TodayItem } from "@/components/home/TodayCard";
import { Badge } from "@/components/ui/primitives";
import { SkeletonBlock } from "@/components/ui/Skeleton";
const YearlyComparisonChart = lazy(() => import("@/components/home/YearlyComparisonChart").then((m) => ({ default: m.YearlyComparisonChart })));
import { InstallAppCard } from "@/components/ui/InstallApp";
import type { Role } from "@/types/domain";

const AUDIT_ACTION_ICON: Record<AuditAction, typeof Plus> = { INSERT: Plus, UPDATE: Pencil, DELETE: Trash2 };
const AUDIT_ACTION_COLOR: Record<AuditAction, string> = { INSERT: T.green, UPDATE: T.amber, DELETE: T.red };

function relativeTime(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "ទើបតែឥឡូវ";
  if (mins < 60) return `${mins} នាទីមុន`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} ម៉ោងមុន`;
  return `${Math.floor(hrs / 24)} ថ្ងៃមុន`;
}

export function HomePage({ role }: { role: Role }) {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const enabled = !!profile?.farmId;
  const showFarm = can(role, "farm");
  const showSales = can(role, "sales");
  const showPayroll = can(role, "payWages");
  const showDebt = can(role, "addExpense") || can(role, "viewReports");
  const showActivity = can(role, "viewUsers");

  const farmQ = useFarmSettings(enabled && (showPayroll));
  const showProfit = showFarm && showSales;
  const cats = useCategoryOptions(enabled && (showProfit || showDebt));
  const treesQ = useTrees(enabled && showFarm);
  const workersQ = useWorkers(enabled && (showFarm || showPayroll || can(role, "logWork")));
  const eventsQ = useEvents(enabled && showFarm);
  const careQ = useCareLogs(enabled && showFarm);
  const expensesQ = useExpenses(enabled && (showFarm || showSales || showDebt));
  const salesQ = useSales(enabled && showSales);
  const customersQ = useCustomers(enabled && showSales);
  const vendorsQ = useVendors(enabled && showDebt);
  const workLogsQ = useWorkLogs(enabled && (showPayroll || can(role, "logWork")));
  const paymentsQ = usePayrollPayments(enabled && showPayroll);
  const auditQ = useAuditLogs(enabled && showActivity);

  const trees = treesQ.data ?? NONE;
  const workers = workersQ.data ?? NONE;
  const events = eventsQ.data ?? NONE;
  const careLogs = careQ.data ?? NONE;
  const expenses = expensesQ.data ?? NONE;
  const sales = salesQ.data ?? NONE;
  const customers = customersQ.data ?? NONE;
  const vendors = vendorsQ.data ?? NONE;
  const workLogs = workLogsQ.data ?? NONE;
  const payments = paymentsQ.data ?? NONE;
  const auditLogs = auditQ.data ?? NONE;

  const needsAttention = trees.filter((t) => t.health === "needs_care" || t.health === "sick");
  const yearEvents = events.filter((e) => new Date(e.date).getFullYear() === thisYear);
  const totals = yearEvents.reduce(
    (a, e) => {
      if (e.type === "harvested") a.harvested += e.quantity;
      else if (e.type === "fallen") a.fallen += e.quantity;
      else if (e.type === "rotten") a.rotten += e.quantity;
      else if (e.type === "ripeFallen") a.ripeFallen += e.quantity;
      return a;
    },
    { harvested: 0, fallen: 0, rotten: 0, ripeFallen: 0 }
  );
  const totalWeight = yearEvents.filter((e) => e.type === "harvested").reduce((s, e) => s + (e.weightKg || 0), 0);
  const salesIn = (prefix: string) => fmtCurrency(sales.filter((s) => s.date.startsWith(prefix)).reduce((t, s) => t + s.totalRevenueKhr, 0), "KHR");
  const usesFarm = showFarm && (trees.length > 0 || events.length > 0);

  const payroll = useMemo(
    () => (farmQ.data ? payrollSummary(workers, workLogs, payments, { startDay: farmQ.data.payrollCycleStartDay, exchangeRate: farmQ.data.exchangeRate }) : null),
    [workers, workLogs, payments, farmQ.data],
  );
  const payrollDueKhr = payroll?.totalDueKhr ?? 0;
  const budget = useMemo(() => budgetStatus(cats.defs, expenses, ymOf(localISO(new Date()))), [cats.defs, expenses]);

  // ---- What needs doing today ----
  const showAttendance = can(role, "logWork");
  const payrollLoading = workersQ.isPending || workLogsQ.isPending || paymentsQ.isPending;
  const showToday = showAttendance || showDebt || showPayroll || showSales;
  const todayLoading = (showAttendance && (workersQ.isPending || workLogsQ.isPending)) || (showDebt && expensesQ.isPending) || (showSales && (salesQ.isPending || customersQ.isPending));
  const today: TodayItem[] = [];
  const iso = todayISO();
  if (showAttendance) {
    const daily = workers.filter((w) => isDailyWorker(w) && w.status === "active" && (!w.startDate || w.startDate <= iso));
    const recorded = new Set(workLogs.filter((l) => l.date === iso && l.dayAmount != null).map((l) => l.workerId));
    const n = daily.filter((w) => recorded.has(w.id)).length;
    if (daily.length > 0) today.push({
      key: "attendance", icon: ClipboardCheck, tone: C.accent, done: n === daily.length, onClick: () => navigate("/attendance"),
      label: n === daily.length ? "កត់វត្តមានរួចហើយ" : "កត់វត្តមានកម្មករ",
      detail: n === 0 ? `មិនទាន់កត់ · ${daily.length} នាក់` : `កត់រួច ${n}/${daily.length} នាក់`,
    });
  }
  const isDue = (g: { state: DueState }) => g.state === "overdue" || g.state === "today";
  const names = (gs: { name: string }[]) => gs.slice(0, 2).map((g) => g.name).join(", ") + (gs.length > 2 ? ` +${gs.length - 2}` : "");
  const dueOut = useMemo(() => (showDebt ? vendorDebts(expenses, vendors) : []), [showDebt, expenses, vendors]).filter(isDue);
  const dueIn = useMemo(() => (showSales ? customerDebts(sales, customers) : []), [showSales, sales, customers]).filter(isDue);
  if (dueOut.length) today.push({ key: "out", icon: Receipt, tone: C.owed, label: `បង់ប្រាក់ដេប៉ូ ${dueOut.length} កន្លែង`, detail: `ដល់កំណត់ · ${names(dueOut)}`, onClick: () => navigate("/expenses?tab=settle") });
  if (dueIn.length) today.push({ key: "in", icon: HandCoins, tone: C.goldDeep, label: `ទារប្រាក់អតិថិជន ${dueIn.length} នាក់`, detail: `ដល់កំណត់ · ${names(dueIn)}`, onClick: () => navigate("/sales?tab=debts") });
  if (showPayroll && payroll && !payrollLoading) {
    const missed = payroll.salaries.filter((r) => r.missedPrev).length;
    const unpaid = payroll.salaries.filter((r) => !r.paid && r.amount > 0).length;
    if (missed) today.push({ key: "missed", icon: Wallet, tone: C.owed, label: `បើកប្រាក់ខែខួបមុន ${missed} នាក់`, detail: "ហួសថ្ងៃបើកប្រាក់", onClick: () => navigate("/payroll") });
    if (unpaid && payroll.daysToPayday <= 3) today.push({ key: "payday", icon: Wallet, tone: C.goldDeep, label: `បើកប្រាក់ខែ ${unpaid} នាក់`, detail: payroll.daysToPayday === 0 ? "ថ្ងៃនេះ" : `នៅ ${payroll.daysToPayday} ថ្ងៃទៀត`, onClick: () => navigate("/payroll") });
  }
  const overBudget = showDebt ? budget.rows.filter((r) => r.state === "over") : [];
  if (overBudget.length) today.push({ key: "budget", icon: Target, tone: C.red, label: `លើសថវិកា ${overBudget.length} ប្រភេទ`, detail: names(overBudget), onClick: () => navigate("/expenses") });

  const recentActivity = useMemo(() => [...auditLogs].slice(0, 3), [auditLogs]);

  return (
    <div className="pt-1 pb-4 space-y-4">
      <div className="lg:hidden"><InstallAppCard dismissible /></div>
      {todayLoading ? <SkeletonBlock height={120} /> : (showToday || today.length > 0) && <TodayCard items={today} />}

      <div className="space-y-4 tablet:space-y-0 tablet:columns-2 tablet:gap-4 *:break-inside-avoid tablet:*:mb-4 empty:hidden">
      {(showSales || showDebt) && !(showSales && (salesQ.isPending || customersQ.isPending)) && !(showDebt && expensesQ.isPending) && (
        <DebtRemindersCard
          sales={sales} customers={customers} expenses={expenses} vendors={vendors}
          showIn={showSales} showOut={showDebt}
          onOpenIn={() => navigate("/sales?tab=debts")}
          onOpenOut={() => navigate("/expenses?tab=settle")}
        />
      )}

      {showPayroll && payroll && !payrollLoading && (
        <PayrollCard summary={payroll} onOpen={() => navigate("/payroll")} />
      )}

      {showProfit && !(expensesQ.isPending || salesQ.isPending) && (
        <MonthlyProfitCard
          sales={sales}
          expenses={expenses}
          categoryLabel={cats.label}
          payrollDueKhr={showPayroll ? payrollDueKhr : undefined}
          onOpenReport={can(role, "viewReports") ? () => navigate("/reports") : undefined}
        />
      )}

      {budget.rows.length > 0 && <BudgetOverview status={budget} compact onOpen={() => navigate("/expenses")} />}
      </div>

      {/* Sales staff don't see profit, so show them what was sold. */}
      {showSales && !showProfit && !salesQ.isPending && (
        <SummaryStrip className="" items={[
          { label: "លក់បានខែនេះ", value: salesIn(iso.slice(0, 7)), color: C.greenMid, onClick: () => navigate("/sales") },
          { label: `លក់បានឆ្នាំ ${thisYear}`, value: salesIn(String(thisYear)), color: C.greenMid },
        ]} />
      )}

      {/* Farm figures only once there are trees (or fruit) to count. */}
      {usesFarm && (
        <SummaryStrip className="" items={[
          { label: "ដើមទុរេន", value: trees.length, onClick: () => navigate("/trees") },
          { label: `បេះបានឆ្នាំ ${thisYear}`, value: `${totals.harvested} ផ្លែ`, color: C.greenMid, sub: `${totalWeight.toFixed(0)} kg` },
          { label: "បាត់បង់", value: `${totals.fallen + totals.rotten + totals.ripeFallen} ផ្លែ`, color: C.goldDeep, sub: "ជ្រុះ + ខូច" },
        ]} />
      )}

      {(usesFarm || (showProfit && (sales.length > 0 || expenses.length > 0))) && (
        <Suspense fallback={<div style={{ height: 260 }} />}><YearlyComparisonChart events={events} sales={sales} expenses={expenses} showYield={usesFarm} showMoney={showProfit} thisYear={thisYear} /></Suspense>
      )}

      <div className="grid grid-cols-1 tablet:grid-cols-2 gap-4">
        {showFarm && needsAttention.length > 0 && (
          <div className="rounded-2xl p-4" style={{ background: tint(C.red, 8), border: `1px solid ${tint(C.red, 20)}` }}>
            <div className="flex items-center gap-2 mb-2"><AlertTriangle size={16} color={C.red} /><span className="text-sm font-semibold" style={{ color: C.red }}>ដើមត្រូវការការថែទាំ ({needsAttention.length})</span></div>
            <div className="space-y-1.5">
              {needsAttention.slice(0, 4).map((t) => (
                <button key={t.id} onClick={() => navigate(`/trees/${t.id}`)} className="w-full flex items-center justify-between text-xs py-1 tablet:min-h-11">
                  <span style={{ color: C.ink }}>{t.code} · {t.plot || "គ្មានចម្រៀក"}</span>
                  <Badge label={healthInfo(t.health).label} color={healthInfo(t.health).color} />
                </button>
              ))}
            </div>
          </div>
        )}

        {showFarm && careLogs.length > 0 && (
          <div className="rounded-2xl p-4" style={{ background: C.card, border: `1px solid ${C.line}` }}>
            <div className="text-sm font-semibold mb-3" style={{ color: C.green }}>សកម្មភាពថែទាំថ្មីៗ</div>
            <div className="space-y-2.5">
              {[...careLogs].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 4).map((c) => {
                const ci = careInfo(c.type); const Icon = ci.icon;
                const t = trees.find((tt) => tt.id === c.treeId);
                return (
                  <div key={c.id} className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ background: tint(ci.color, 10) }}><Icon size={14} color={ci.color} /></div>
                    <div className="flex-1 min-w-0"><div className="text-xs font-medium truncate" style={{ color: C.ink }}>{ci.label} · {t ? t.code : "ដើមទាំងអស់"}</div><div className="text-[0.65625rem]" style={{ color: C.inkSoft }}>{fmtDate(c.date)}</div></div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {showActivity && recentActivity.length > 0 && (
          <div className="rounded-2xl p-4" style={{ background: C.card, border: `1px solid ${C.line}` }}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5"><History size={15} color={C.green} /><span className="text-sm font-semibold" style={{ color: C.green }}>សកម្មភាពថ្មីៗក្នុងចម្ការ</span></div>
              <button onClick={() => navigate("/audit")} className="text-[0.6875rem] font-semibold" style={{ color: C.greenMid }}>មើលទាំងអស់</button>
            </div>
            <div className="space-y-2.5">
              {recentActivity.map((l) => {
                const Icon = AUDIT_ACTION_ICON[l.action];
                const color = AUDIT_ACTION_COLOR[l.action];
                return (
                  <div key={l.id} className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ background: tint(color, 10) }}><Icon size={13} color={color} /></div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium truncate" style={{ color: C.ink }}>
                        {AUDIT_ACTION_LABELS[l.action]} {AUDIT_TABLE_LABELS[l.tableName] ?? l.tableName}{l.summary ? ` · ${l.summary}` : ""}
                      </div>
                      <div className="text-[0.65625rem]" style={{ color: C.inkSoft }}>{l.actorName ?? "—"} · {relativeTime(l.createdAt)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
