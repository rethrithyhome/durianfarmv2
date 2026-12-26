import { AppErrorBoundary } from "@/components/AppErrorBoundary";
import { FileReadySheet } from "@/components/ui/FileReadySheet";
import { ScrollMemory } from "@/components/ScrollMemory";
import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { useFarmSettings } from "@/hooks/useFarmSettings";
import { useOnlineSync } from "@/hooks/useOnlineSync";
import { LoginPage } from "@/pages/LoginPage";
import { PendingApprovalPage } from "@/pages/PendingApprovalPage";
import { HomePage } from "@/pages/HomePage";
import { DurianMark } from "@/components/ui/DurianMark";
import { BottomNav } from "@/components/layout/BottomNav";
import { Sidebar } from "@/components/layout/Sidebar";
import { C } from "@/lib/tokens";
import { APP_TABS, currentTabKey, roleInfo } from "@/lib/permissions";
import type { FarmSettings, Role } from "@/types/domain";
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

/** Titles of pages that have no tab of their own. */
const PAGE_TITLES: Record<string, string> = { attendance: "វត្តមានកម្មករ", batches: "បាច់ប្រមូលផល", audit: "ប្រវត្តិកែប្រែ" };

function usePageTitle() {
  const { pathname } = useLocation();
  if (/^\/trees\/[^/]+$/.test(pathname)) return "ព័ត៌មានលម្អិតដើមទុរេន";
  const key = currentTabKey(pathname);
  return PAGE_TITLES[key] ?? APP_TABS.find((t) => t.key === key)?.label ?? "ទំព័រដើម";
}

function MobileHeader({ farm, role, profile, sync }: { farm: FarmSettings; role: Role; profile: NonNullable<ReturnType<typeof useAuth>["profile"]>; sync: ReturnType<typeof useOnlineSync> }) {
  const navigate = useNavigate();
  const isHome = useLocation().pathname === "/";
  const title = usePageTitle();
  const RoleIcon = roleInfo(role).icon;
  return (
    <div data-app-header className="sticky top-0 z-30 px-4 pt-3 pb-2 no-print lg:hidden short:static short:pt-2" style={{ background: `color-mix(in srgb, ${C.bg} 86%, transparent)`, backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" }}>
      <div className="flex items-center gap-2.5 min-h-11">
        {farm.logo ? <img src={farm.logo} alt="" className="w-[34px] h-[34px] rounded-full object-cover shrink-0" style={{ border: `1px solid ${C.line}` }} /> : <DurianMark size={34} />}
        <div className="flex-1 min-w-0">
          {/* On the home page the farm is the title; elsewhere, the page is. */}
          <h1 className={`font-extrabold leading-tight ${isHome ? "text-[0.9375rem]" : "text-lg"}`} style={{ color: C.green }}>{isHome ? farm.farmName : title}</h1>
          <div className="text-[0.6875rem] truncate" style={{ color: C.inkSoft }}>{isHome ? `${roleInfo(role).label} · ${profile.name}` : farm.farmName}</div>
        </div>
        <SyncStatus sync={sync} />
        <button onClick={() => navigate("/settings")} aria-label="គណនី និងកំណត់" className="w-11 h-11 -mr-1.5 flex items-center justify-center shrink-0">
          <span className="w-9 h-9 rounded-full overflow-hidden flex items-center justify-center" style={{ background: C.bgAlt, border: `1px solid ${C.line}` }}>
            {profile.photo ? <img src={profile.photo} alt="" className="w-full h-full object-cover" /> : <RoleIcon size={16} color={C.greenMid} />}
          </span>
        </button>
      </div>
    </div>
  );
}

function DesktopTopBar() {
  const title = usePageTitle();
  return (
    <div className="hidden lg:flex items-center justify-between px-8 py-3.5 no-print" style={{ borderBottom: `1px solid ${C.line}` }}>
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
        <FileReadySheet />
        <ScrollMemory />
        <Sidebar role={role} visibility={farm.visibility} farm={farm} profile={profile} online={online} pending={pending} />

        <div className="flex-1 min-w-0 flex flex-col short:pl-[calc(80px+env(safe-area-inset-left))] short:pr-[env(safe-area-inset-right)]">
          <MobileHeader farm={farm} role={role} profile={profile} sync={sync} />
          <DesktopTopBar />

          <main className="flex-1 px-4 lg:px-8 py-1 lg:py-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-10 short:pb-8 rise" key={location.pathname}>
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
