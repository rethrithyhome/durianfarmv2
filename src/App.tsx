import { AppErrorBoundary } from "@/components/AppErrorBoundary";
import { ScrollMemory } from "@/components/ScrollMemory";
import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { useFarmSettings } from "@/hooks/useFarmSettings";
import { useOnlineSync } from "@/hooks/useOnlineSync";
import { LoginPage } from "@/pages/LoginPage";
import { PendingApprovalPage } from "@/pages/PendingApprovalPage";
import { HomePage } from "@/pages/HomePage";
import { DurianMark } from "@/components/ui/DurianMark";
import { Sidebar } from "@/components/layout/Sidebar";
import { C, R, SHADOW, tint } from "@/lib/tokens";
import { APP_TABS, getVisibleTabs, roleInfo } from "@/lib/permissions";
import { LogOut, MoreHorizontal, X } from "lucide-react";
import * as api from "@/api";
import type { FarmSettings, Role, TabKey } from "@/types/domain";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { SkeletonList } from "@/components/ui/Skeleton";
import { SyncStatus } from "@/components/layout/SyncStatus";

// Pages load on first visit, so opening the app only downloads the home
// screen (charts, maps and PDF tools come later, when needed).
const WorkersPage = lazy(() => import("@/pages/WorkersPage").then((m) => ({ default: m.WorkersPage })));
const PayrollPage = lazy(() => import("@/pages/PayrollPage").then((m) => ({ default: m.PayrollPage })));
const TreesPage = lazy(() => import("@/pages/TreesPage").then((m) => ({ default: m.TreesPage })));
const TreeDetailPage = lazy(() => import("@/pages/TreeDetailPage").then((m) => ({ default: m.TreeDetailPage })));
const ExpensesPage = lazy(() => import("@/pages/ExpensesPage").then((m) => ({ default: m.ExpensesPage })));
const SalesPage = lazy(() => import("@/pages/SalesPage").then((m) => ({ default: m.SalesPage })));
const SettingsPage = lazy(() => import("@/pages/SettingsPage").then((m) => ({ default: m.SettingsPage })));
const PrintQRPage = lazy(() => import("@/pages/PrintQRPage").then((m) => ({ default: m.PrintQRPage })));
const ReportPage = lazy(() => import("@/pages/ReportPage").then((m) => ({ default: m.ReportPage })));
const AuditLogPage = lazy(() => import("@/pages/AuditLogPage").then((m) => ({ default: m.AuditLogPage })));
const PayrollReportPage = lazy(() => import("@/pages/PayrollReportPage").then((m) => ({ default: m.PayrollReportPage })));
const ExpenseReportPage = lazy(() => import("@/pages/ExpenseReportPage").then((m) => ({ default: m.ExpenseReportPage })));
const VendorReceiptPage = lazy(() => import("@/pages/VendorReceiptPage").then((m) => ({ default: m.VendorReceiptPage })));
const WorkerReportPage = lazy(() => import("@/pages/WorkerReportPage").then((m) => ({ default: m.WorkerReportPage })));
const TreeReportPage = lazy(() => import("@/pages/TreeReportPage").then((m) => ({ default: m.TreeReportPage })));
const TreeMapPage = lazy(() => import("@/pages/TreeMapPage").then((m) => ({ default: m.TreeMapPage })));
const PaidStampPage = lazy(() => import("@/pages/PaidStampPage").then((m) => ({ default: m.PaidStampPage })));
const AttendancePage = lazy(() => import("@/pages/AttendancePage").then((m) => ({ default: m.AttendancePage })));
const BatchesPage = lazy(() => import("@/pages/BatchesPage").then((m) => ({ default: m.BatchesPage })));
const PublicTracePage = lazy(() => import("@/pages/PublicTracePage").then((m) => ({ default: m.PublicTracePage })));

function LoadingScreen({ failed, onRetry }: { failed?: boolean; onRetry?: () => void }) {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: C.bg }}>
      <div className="flex flex-col items-center gap-3 px-6 text-center">
        <DurianMark size={52} />
        {failed ? (
          <>
            <div className="text-sm" style={{ color: C.ink }}>
              {navigator.onLine ? "ផ្ទុកទិន្នន័យមិនបាន — អ៊ីនធឺណិតខ្សោយ" : "គ្មានអ៊ីនធឺណិត"}
            </div>
            <button onClick={onRetry} className="rounded-xl px-5 py-2.5 text-sm font-bold" style={{ background: "var(--grad-primary)", color: "#fff" }}>ព្យាយាមម្តងទៀត</button>
          </>
        ) : (
          <div className="text-sm" style={{ color: C.inkSoft }}>កំពុងផ្ទុកទិន្នន័យ...</div>
        )}
      </div>
    </div>
  );
}

function currentTabKey(pathname: string): TabKey {
  return (pathname.split("/")[1] || "home") as TabKey;
}

function BottomNav({ role, visibility }: { role: Role; visibility: FarmSettings["visibility"] }) {
  const tabs = getVisibleTabs(role, visibility);
  const location = useLocation();
  const navigate = useNavigate();
  const currentTab = currentTabKey(location.pathname);
  // "closing" keeps the menu on screen while it shrinks back into the button.
  const [more, setMore] = useState<"closed" | "open" | "closing">("closed");
  const moreOpen = more === "open";
  const closeMore = () => setMore((m) => (m === "open" ? "closing" : m));
  useEffect(() => {
    if (more === "closing") {
      const t = setTimeout(() => setMore("closed"), 140);
      return () => clearTimeout(t);
    }
    if (more === "open") {
      const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMore("closing"); };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }
  }, [more]);

  // More than 5 tabs is cramped on a phone screen — keep the first 4
  // directly reachable and tuck the rest behind a "More" sheet instead
  // of shrinking every icon to fit.
  const MAX_VISIBLE = 4;
  const overflowing = tabs.length > MAX_VISIBLE + 1;
  const primary = overflowing ? tabs.slice(0, MAX_VISIBLE) : tabs;
  const overflow = overflowing ? tabs.slice(MAX_VISIBLE) : [];
  const overflowActive = overflow.some((t) => t.key === currentTab);

  const go = (key: TabKey) => { navigate(key === "home" ? "/" : `/${key}`); closeMore(); };

  return (
      <div className="fixed bottom-0 left-0 right-0 z-30 flex justify-center no-print lg:hidden short:top-0 short:right-auto short:items-center short:pl-[env(safe-area-inset-left)]">
        {more !== "closed" && <div className={`fixed inset-0 ${moreOpen ? "more-dim" : "more-dim-out"}`} style={{ background: "rgba(20,26,18,0.35)" }} onClick={closeMore} />}
        <div className="relative w-full max-w-md px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] short:w-[84px] short:h-full short:px-2 short:pt-2 short:pb-[max(8px,env(safe-area-inset-bottom))]">
          <div className="relative flex items-center justify-between px-1 py-1.5 short:flex-col short:items-stretch short:h-full" style={{ background: "var(--grad-primary)", borderRadius: R.lg, boxShadow: SHADOW.float }}>
            {primary.map((it) => {
              const Icon = it.icon;
              const activeItem = currentTab === it.key || (it.key === "home" && location.pathname === "/");
              return (
                <button key={it.key} onClick={() => go(it.key)} className="relative flex-1 flex flex-col items-center gap-0.5 py-1.5 short:justify-center" style={{ background: activeItem ? "rgba(255,255,255,0.14)" : "transparent", borderRadius: R.base }}>
                  {activeItem && <span className="absolute -top-0.5 w-6 h-0.5 rounded-full" style={{ background: C.onGradient }} />}
                  <Icon size={17} color={activeItem ? C.onGradient : "rgba(255,255,255,0.9)"} />
                  <span className="text-[0.5625rem] font-medium" style={{ color: activeItem ? "#fff" : "rgba(255,255,255,0.88)" }}>{it.label}</span>
                </button>
              );
            })}
            {overflow.length > 0 && (
              <button onClick={() => (moreOpen ? closeMore() : setMore("open"))} aria-expanded={moreOpen} aria-haspopup="menu" className="relative flex-1 flex flex-col items-center gap-0.5 py-1.5 short:justify-center" style={{ background: overflowActive || moreOpen ? "rgba(255,255,255,0.14)" : "transparent", borderRadius: R.base }}>
                {overflowActive && <span className="absolute -top-0.5 w-6 h-0.5 rounded-full" style={{ background: C.onGradient }} />}
                <span className="transition-transform duration-200" style={{ transform: moreOpen ? "rotate(90deg)" : undefined }}>
                  {moreOpen ? <X size={17} color={C.onGradient} /> : <MoreHorizontal size={17} color={overflowActive ? C.onGradient : "rgba(255,255,255,0.9)"} />}
                </span>
                <span className="text-[0.5625rem] font-medium" style={{ color: overflowActive ? "#fff" : "rgba(255,255,255,0.88)" }}>បន្ថែម</span>
              </button>
            )}
            {more !== "closed" && (
              <div role="menu" className={`${moreOpen ? "more-pop" : "more-pop-out"} absolute right-0 bottom-[calc(100%+10px)] short:right-auto short:left-[calc(100%+10px)] short:bottom-0 grid gap-2 p-2.5`}
                style={{ gridTemplateColumns: `repeat(${Math.min(overflow.length, 3)}, min(5.25rem, calc((100vw - 60px) / 3)))`, background: C.card, borderRadius: R.lg, boxShadow: SHADOW.float }}>
                {overflow.map((it, i) => {
                  const Icon = it.icon;
                  const active = currentTab === it.key;
                  return (
                    <button key={it.key} role="menuitem" onClick={() => go(it.key)} className="more-item flex flex-col items-center gap-1.5 px-1 py-3" style={{ animationDelay: `${40 + i * 45}ms`, borderRadius: R.base, background: active ? tint(C.green, 12) : C.bgAlt, border: `1.5px solid ${active ? C.green : "transparent"}` }}>
                      <Icon size={20} color={active ? C.green : C.ink} />
                      <span className="text-[0.6875rem] font-medium text-center" style={{ color: active ? C.green : C.ink }}>{it.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
  );
}

function MobileHeader({ farm, role, profile, sync }: { farm: FarmSettings; role: Role; profile: NonNullable<ReturnType<typeof useAuth>["profile"]>; sync: ReturnType<typeof useOnlineSync> }) {
  const confirm = useConfirm();
  return (
    <div data-app-header className="sticky top-0 z-30 px-4 pt-4 pb-3 no-print lg:hidden short:static short:pt-2 short:pb-2" style={{ background: `color-mix(in srgb, ${C.bg} 86%, transparent)`, backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" }}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          {farm.logo ? <img src={farm.logo} alt="logo" className="w-[34px] h-[34px] rounded-full object-cover" style={{ border: `1px solid ${C.line}` }} /> : <DurianMark size={34} />}
          <div>
            <div className="font-extrabold text-[0.9375rem] leading-tight" style={{ color: C.green }}>{farm.farmName}</div>
            <div className="text-[0.6875rem] flex items-center gap-1.5" style={{ color: C.inkSoft }}>
              {roleInfo(role).label} · {profile.name}
              <SyncStatus sync={sync} />
            </div>
          </div>
        </div>
        <button onClick={async () => { if (await confirm({ title: "ចាកចេញពីគណនី?", message: "អ្នកនឹងត្រូវបញ្ចូល email និងពាក្យសម្ងាត់ម្តងទៀត ដើម្បីចូលប្រើប្រព័ន្ធ។", confirmLabel: "ចាកចេញ", danger: true })) api.signOut(); }} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: C.bgAlt }}><LogOut size={15} color={C.red} /></button>
      </div>
    </div>
  );
}

function DesktopTopBar() {
  const location = useLocation();
  const tab = APP_TABS.find((t) => t.key === currentTabKey(location.pathname));
  const isTreeDetail = /^\/trees\/[^/]+$/.test(location.pathname);
  const title = isTreeDetail ? "ព័ត៌មានលម្អិតដើមទុរេន" : tab?.label ?? "ទំព័រដើម";
  return (
    <div className="hidden lg:flex items-center justify-between px-8 py-5 no-print" style={{ borderBottom: `1px solid ${C.line}` }}>
      <h1 className="text-lg" style={{ color: C.green, fontWeight: "var(--font-heading-weight)" as never, letterSpacing: "-0.02em" }}>{title}</h1>
    </div>
  );
}

function RestorePendingRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    const pending = sessionStorage.getItem("postLoginPath");
    if (pending) {
      sessionStorage.removeItem("postLoginPath");
      navigate(pending, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

function AuthedShell() {
  const { profile, refreshProfile } = useAuth();
  const farmQuery = useFarmSettings(true);
  const sync = useOnlineSync();
  const { online, pending } = sync;
  const location = useLocation();

  // Couldn't load (weak/no signal and nothing saved on the phone yet):
  // offer a retry instead of spinning forever.
  if (!farmQuery.data || !profile) {
    const failed = (!farmQuery.data && farmQuery.isError) || (!profile && !farmQuery.isLoading);
    return <LoadingScreen failed={failed} onRetry={() => { if (!profile) refreshProfile(); farmQuery.refetch(); }} />;
  }
  const farm = farmQuery.data;
  const role = profile.role;

  return (
    <ThemeProvider theme={farm.theme}>
      <div className="min-h-screen flex" style={{ backgroundColor: C.bg, backgroundImage: "var(--bg-pattern)", backgroundAttachment: "fixed" }}>
        <RestorePendingRedirect />
        <ScrollMemory />
        <Sidebar role={role} visibility={farm.visibility} farm={farm} profile={profile} online={online} pending={pending} />

        <div className="flex-1 min-w-0 flex flex-col short:pl-[calc(80px+env(safe-area-inset-left))] short:pr-[env(safe-area-inset-right)]">
          <MobileHeader farm={farm} role={role} profile={profile} sync={sync} />
          <DesktopTopBar />

          <main className="flex-1 px-4 lg:px-8 py-1 lg:py-6 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-10 short:pb-8 rise" key={location.pathname}>
            <div className="max-w-6xl mx-auto">
              <AppErrorBoundary resetKey={location.pathname}>
              <Suspense fallback={<SkeletonList count={5} />}>
              <Routes>
                <Route path="/" element={<HomePage role={role} />} />
                <Route path="/workers" element={<WorkersPage role={role} farm={farm} />} />
                <Route path="/payroll" element={<PayrollPage role={role} farm={farm} />} />
                <Route path="/trees" element={<TreesPage role={role} scopedPlots={profile.plots} />} />
                <Route path="/trees/:id" element={<TreeDetailPage role={role} scopedPlots={profile.plots} />} />
                <Route path="/expenses" element={<ExpensesPage role={role} farm={farm} />} />
                <Route path="/sales" element={<SalesPage role={role} farm={farm} />} />
                <Route path="/settings" element={<SettingsPage role={role} farm={farm} />} />
                <Route path="/print-qr" element={<PrintQRPage />} />
                <Route path="/reports" element={<ReportPage />} />
                <Route path="/audit" element={<AuditLogPage />} />
                <Route path="/payroll-report" element={<PayrollReportPage />} />
                <Route path="/expense-report" element={<ExpenseReportPage />} />
                <Route path="/vendor-receipt" element={<VendorReceiptPage />} />
                <Route path="/worker-report" element={<WorkerReportPage />} />
                <Route path="/tree-report" element={<TreeReportPage />} />
                <Route path="/tree-map" element={<TreeMapPage />} />
                <Route path="/batches" element={<BatchesPage />} />
                <Route path="/attendance" element={<AttendancePage role={role} />} />
                <Route path="/paid-stamp" element={<PaidStampPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              </Suspense>
              </AppErrorBoundary>
            </div>
          </main>
        </div>

        <BottomNav role={role} visibility={farm.visibility} />
      </div>
    </ThemeProvider>
  );
}

export default function App() {
  const { loading, session, profile } = useAuth();

  // Public traceability pages are meant to be opened by anyone who scans
  // a batch QR code — cold, with no session — so this check happens
  // before the login gate below, not after.
  if (window.location.pathname.startsWith("/trace/")) {
    return (
      <BrowserRouter>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/trace/:code" element={<PublicTracePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    );
  }

  if (loading) return <LoadingScreen />;
  if (!session) {
    const path = window.location.pathname + window.location.search;
    if (path !== "/" && path !== "") sessionStorage.setItem("postLoginPath", path);
    return <LoginPage />;
  }
  if (profile && !profile.farmId) return <PendingApprovalPage />;

  return (
    <BrowserRouter>
      <AuthedShell />
    </BrowserRouter>
  );
}
