import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { useFarmSettings } from "@/hooks/useFarmSettings";
import { useOnlineSync } from "@/hooks/useOnlineSync";
import { LoginPage } from "@/pages/LoginPage";
import { PendingApprovalPage } from "@/pages/PendingApprovalPage";
import { HomePage } from "@/pages/HomePage";
import { WorkersPage } from "@/pages/WorkersPage";
import { PayrollPage } from "@/pages/PayrollPage";
import { TreesPage } from "@/pages/TreesPage";
import { TreeDetailPage } from "@/pages/TreeDetailPage";
import { ExpensesPage } from "@/pages/ExpensesPage";
import { SalesPage } from "@/pages/SalesPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { PrintQRPage } from "@/pages/PrintQRPage";
import { ReportPage } from "@/pages/ReportPage";
import { AuditLogPage } from "@/pages/AuditLogPage";
import { PayrollReportPage } from "@/pages/PayrollReportPage";
import { ExpenseReportPage } from "@/pages/ExpenseReportPage";
import { VendorReceiptPage } from "@/pages/VendorReceiptPage";
import { WorkerReportPage } from "@/pages/WorkerReportPage";
import { TreeReportPage } from "@/pages/TreeReportPage";
import { TreeMapPage } from "@/pages/TreeMapPage";
import { BatchesPage } from "@/pages/BatchesPage";
import { PublicTracePage } from "@/pages/PublicTracePage";
import { DurianMark } from "@/components/ui/DurianMark";
import { Sidebar } from "@/components/layout/Sidebar";
import { SheetModal } from "@/components/ui/SheetModal";
import { C, R, SHADOW, tint } from "@/lib/tokens";
import { APP_TABS, getVisibleTabs, roleInfo } from "@/lib/permissions";
import { LogOut, WifiOff, MoreHorizontal } from "lucide-react";
import * as api from "@/api";
import type { FarmSettings, Role, TabKey } from "@/types/domain";
import { useConfirm } from "@/components/ui/ConfirmDialog";

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: C.bg }}>
      <div className="flex flex-col items-center gap-3">
        <DurianMark size={52} />
        <div className="text-sm" style={{ color: C.inkSoft }}>កំពុងផ្ទុកទិន្នន័យ...</div>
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
  const [moreOpen, setMoreOpen] = useState(false);

  // More than 5 tabs is cramped on a phone screen — keep the first 4
  // directly reachable and tuck the rest behind a "More" sheet instead
  // of shrinking every icon to fit.
  const MAX_VISIBLE = 4;
  const overflowing = tabs.length > MAX_VISIBLE + 1;
  const primary = overflowing ? tabs.slice(0, MAX_VISIBLE) : tabs;
  const overflow = overflowing ? tabs.slice(MAX_VISIBLE) : [];
  const overflowActive = overflow.some((t) => t.key === currentTab);

  const go = (key: TabKey) => { navigate(key === "home" ? "/" : `/${key}`); setMoreOpen(false); };

  return (
    <>
      <div className="fixed bottom-0 left-0 right-0 z-30 flex justify-center no-print lg:hidden">
        <div className="w-full max-w-md px-3" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
          <div className="flex items-center justify-between px-1 py-1.5" style={{ background: "var(--grad-primary)", borderRadius: R.lg, boxShadow: SHADOW.float }}>
            {primary.map((it) => {
              const Icon = it.icon;
              const activeItem = currentTab === it.key || (it.key === "home" && location.pathname === "/");
              return (
                <button key={it.key} onClick={() => go(it.key)} className="relative flex-1 flex flex-col items-center gap-0.5 py-1.5" style={{ background: activeItem ? "rgba(255,255,255,0.14)" : "transparent", borderRadius: R.base }}>
                  {activeItem && <span className="absolute -top-0.5 w-6 h-0.5 rounded-full" style={{ background: C.gold }} />}
                  <Icon size={17} color={activeItem ? C.gold : "#C9D2C4"} />
                  <span className="text-[9px] font-medium" style={{ color: activeItem ? "#fff" : "#B7C2B1" }}>{it.label}</span>
                </button>
              );
            })}
            {overflow.length > 0 && (
              <button onClick={() => setMoreOpen(true)} className="relative flex-1 flex flex-col items-center gap-0.5 py-1.5" style={{ background: overflowActive ? "rgba(255,255,255,0.14)" : "transparent", borderRadius: R.base }}>
                {overflowActive && <span className="absolute -top-0.5 w-6 h-0.5 rounded-full" style={{ background: C.gold }} />}
                <MoreHorizontal size={17} color={overflowActive ? C.gold : "#C9D2C4"} />
                <span className="text-[9px] font-medium" style={{ color: overflowActive ? "#fff" : "#B7C2B1" }}>បន្ថែម</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {moreOpen && (
        <SheetModal title="ម៉ឺនុយបន្ថែម" onClose={() => setMoreOpen(false)}>
          <div className="grid grid-cols-3 gap-2.5">
            {overflow.map((it) => {
              const Icon = it.icon;
              const active = currentTab === it.key;
              return (
                <button key={it.key} onClick={() => go(it.key)} className="flex flex-col items-center gap-1.5 rounded-2xl p-3.5" style={{ background: active ? tint(C.green, 12) : C.bgAlt, border: `1.5px solid ${active ? C.green : "transparent"}` }}>
                  <Icon size={20} color={active ? C.green : C.ink} />
                  <span className="text-[11px] font-medium text-center" style={{ color: active ? C.green : C.ink }}>{it.label}</span>
                </button>
              );
            })}
          </div>
        </SheetModal>
      )}
    </>
  );
}

function MobileHeader({ farm, role, profile, online, pending }: { farm: FarmSettings; role: Role; profile: NonNullable<ReturnType<typeof useAuth>["profile"]>; online: boolean; pending: number }) {
  const confirm = useConfirm();
  return (
    <div className="sticky top-0 z-30 px-4 pt-4 pb-3 no-print lg:hidden" style={{ background: `color-mix(in srgb, ${C.bg} 86%, transparent)`, backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" }}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          {farm.logo ? <img src={farm.logo} alt="logo" className="w-[34px] h-[34px] rounded-full object-cover" style={{ border: `1px solid ${C.line}` }} /> : <DurianMark size={34} />}
          <div>
            <div className="font-extrabold text-[15px] leading-tight" style={{ color: C.green }}>{farm.farmName}</div>
            <div className="text-[11px] flex items-center gap-1.5" style={{ color: C.inkSoft }}>
              {roleInfo(role).label} · {profile.name}
              {!online && (
                <span className="flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-semibold" style={{ background: `color-mix(in srgb, ${C.goldDeep} 14%, transparent)`, color: C.goldDeep }}>
                  <WifiOff size={9} /> គ្មានអ៊ីនធឺណិត{pending > 0 ? ` · ${pending}` : ""}
                </span>
              )}
              {online && pending > 0 && (
                <span className="flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-semibold" style={{ background: `color-mix(in srgb, ${C.greenMid} 14%, transparent)`, color: C.greenMid }}>
                  កំពុងបញ្ជូន {pending}...
                </span>
              )}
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
  const { profile } = useAuth();
  const farmQuery = useFarmSettings(true);
  const { online, pending } = useOnlineSync();
  const location = useLocation();

  if (farmQuery.isLoading || !farmQuery.data || !profile) return <LoadingScreen />;
  const farm = farmQuery.data;
  const role = profile.role;

  return (
    <ThemeProvider theme={farm.theme}>
      <div className="min-h-screen flex" style={{ backgroundColor: C.bg, backgroundImage: "var(--bg-pattern)", backgroundAttachment: "fixed" }}>
        <RestorePendingRedirect />
        <Sidebar role={role} visibility={farm.visibility} farm={farm} profile={profile} online={online} pending={pending} />

        <div className="flex-1 min-w-0 flex flex-col">
          <MobileHeader farm={farm} role={role} profile={profile} online={online} pending={pending} />
          <DesktopTopBar />

          <main className="flex-1 px-4 lg:px-8 py-1 lg:py-6 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-10 rise" key={location.pathname}>
            <div className="max-w-6xl mx-auto">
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
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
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
        <Routes>
          <Route path="/trace/:code" element={<PublicTracePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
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
