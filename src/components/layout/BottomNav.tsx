import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ClipboardCheck, MoreHorizontal, Plus, Receipt, Stamp, type LucideIcon } from "lucide-react";
import type { FarmSettings, Role, TabKey } from "@/types/domain";
import { useSales } from "@/hooks/useSales";
import { can, currentTabKey, getVisibleTabs } from "@/lib/permissions";
import { C, R, SHADOW, tint } from "@/lib/tokens";

// Most-used pages first; whatever doesn't fit goes under ⋯.
const ORDER: TabKey[] = ["home", "expenses", "payroll", "workers", "trees", "sales", "settings"];
const SLOTS = 4;

type Menu = "add" | "more";
interface Row { key: string; label: string; icon: LucideIcon; to: string; active?: boolean; note?: string }

/** Phone menu bar: along the bottom, or down the left side when the phone
 * is held sideways (`short:`). ＋ only ever adds something new; other
 * pages are under ⋯. */
export function BottomNav({ role, visibility }: { role: Role; visibility: FarmSettings["visibility"] }) {
  const tabs = getVisibleTabs(role, visibility).sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key));
  const location = useLocation();
  const navigate = useNavigate();
  const currentTab = currentTabKey(location.pathname);
  const barRef = useRef<HTMLDivElement>(null);
  // "closing" keeps the menu on screen while it shrinks back into its button.
  // x/y: the button's centre inside the bar, where the menu springs from.
  const [menu, setMenu] = useState<{ kind: Menu; x: number; y: number; closing?: boolean } | null>(null);
  const isOpen = (kind: Menu) => menu?.kind === kind && !menu.closing;
  const close = () => setMenu((m) => (m ? { ...m, closing: true } : m));
  const toggle = (kind: Menu, btn: HTMLElement) => {
    if (isOpen(kind)) { close(); return; }
    const bar = barRef.current!.getBoundingClientRect(), b = btn.getBoundingClientRect();
    setMenu({ kind, x: b.left + b.width / 2 - bar.left, y: b.top + b.height / 2 - bar.top });
  };
  const closing = menu?.closing;
  const shown = !!menu;
  useEffect(() => {
    if (!shown) return;
    if (closing) {
      const t = setTimeout(() => setMenu(null), 140);
      return () => clearTimeout(t);
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", close); // turned sideways: the button has moved
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("resize", close); };
  }, [shown, closing]);

  const sees = (key: TabKey) => tabs.some((t) => t.key === key);
  const addRows: Row[] = [
    // Last is nearest the button (and the thumb).
    ...(sees("expenses") && can(role, "addExpense") ? [{ key: "stamp", label: "បោះត្រា «ទូទាត់រួច»", icon: Stamp, to: "/paid-stamp" }] : []),
    ...(sees("payroll") && can(role, "logWork") ? [{ key: "attendance", label: "កត់វត្តមានកម្មករ", icon: ClipboardCheck, to: "/attendance" }] : []),
    ...(sees("expenses") && can(role, "addExpense") ? [{ key: "expense", label: "ចំណាយថ្មី", icon: Receipt, to: "/expenses?new=1" }] : []),
  ];
  const hasAdd = addRows.length > 0;
  const slots = hasAdd ? SLOTS : SLOTS + 1;
  const primary = tabs.length > slots ? tabs.slice(0, slots - 1) : tabs;
  const overflow = tabs.slice(primary.length);
  // The page itself, or a page opened from the ＋ menu, keeps its tab lit.
  const litTab = ({ attendance: "payroll", "paid-stamp": "expenses" } as Record<string, TabKey>)[currentTab] ?? currentTab;

  const unpaidSales = useSales(menu?.kind === "more" && overflow.some((t) => t.key === "sales")).data?.filter((s) => !s.paid).length;
  const moreRows: Row[] = overflow.map((t) => ({
    key: t.key, label: t.label, icon: t.icon, to: `/${t.key}`, active: litTab === t.key,
    note: t.key === "sales" && unpaidSales ? `ជំពាក់ ${unpaidSales}` : undefined,
  }));
  const rows = menu?.kind === "add" ? addRows : moreRows;

  const go = (to: string) => { navigate(to); close(); };

  const cell = "flex-1 min-w-0 min-h-12 flex flex-col items-center justify-center gap-1 py-1.5";
  const label = (text: string, active: boolean) => <span className={`text-[length:min(0.6875rem,3.3vw,13px)] whitespace-nowrap ${active ? "font-bold" : "font-medium"}`}>{text}</span>;
  const cells = primary.map((it) => {
    const Icon = it.icon;
    const active = litTab === it.key;
    return (
      <button key={it.key} onClick={() => go(it.key === "home" ? "/" : `/${it.key}`)} aria-current={active ? "page" : undefined} className={cell} style={{ color: active ? C.accent : C.inkSoft }}>
        <Icon size={20} strokeWidth={active ? 2.4 : 1.9} />
        {label(it.label, active)}
      </button>
    );
  });
  if (overflow.length) {
    const active = isOpen("more") || overflow.some((t) => t.key === litTab);
    cells.push(
      <button key="more" onClick={(e) => toggle("more", e.currentTarget)} aria-expanded={isOpen("more")} aria-haspopup="menu" className={cell} style={{ color: active ? C.accent : C.inkSoft }}>
        <MoreHorizontal size={20} strokeWidth={active ? 2.6 : 2.1} />
        {label("ម៉ឺនុយ", active)}
      </button>,
    );
  }
  const half = Math.ceil(cells.length / 2);

  return (
    <div className="fixed bottom-0 left-0 right-0 z-30 flex justify-center no-print lg:hidden short:top-0 short:right-auto short:items-center short:pl-[env(safe-area-inset-left)]">
      {menu && <div className={`fixed inset-0 ${closing ? "more-dim-out" : "more-dim"}`} style={{ background: "rgba(20,26,18,0.3)" }} onClick={close} />}
      <div className="relative w-full max-w-md px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] short:w-[84px] short:h-full short:px-2.5 short:pt-2.5 short:pb-[max(10px,env(safe-area-inset-bottom))]">
        <div ref={barRef} className="relative flex items-center px-1.5 py-1.5 short:flex-col short:items-stretch short:h-full" style={{ background: C.card, borderRadius: R.lg, boxShadow: `0 0 0 1px ${C.line}, 0 0 0 5px ${tint(C.card, 55)}, ${SHADOW.float}` }}>
          {hasAdd ? cells.slice(0, half) : cells}
          {hasAdd && (
            <button onClick={(e) => toggle("add", e.currentTarget)} aria-label="បន្ថែមថ្មី" aria-expanded={isOpen("add")} aria-haspopup="menu"
              className="shrink-0 w-12 h-12 mx-1.5 short:mx-auto short:my-1 rounded-full flex items-center justify-center"
              style={{ background: "var(--grad-primary)", color: "#fff", boxShadow: `0 4px 12px ${tint(C.accent, 40)}` }}>
              <Plus size={24} strokeWidth={2.4} className="transition-transform duration-200" style={{ transform: isOpen("add") ? "rotate(45deg)" : undefined }} />
            </button>
          )}
          {hasAdd && cells.slice(half)}

          {menu && (
            <div className={`${closing ? "more-pop-out" : "more-pop"} absolute inset-0 pointer-events-none`} style={{ transformOrigin: `${menu.x}px ${menu.y}px`, "--bx": `${menu.x}px`, "--by": `${menu.y}px` } as React.CSSProperties}>
              <div role="menu" className={`absolute bottom-[calc(100%+16px)] w-[min(17rem,100%)] ${closing ? "" : "pointer-events-auto"} ${menu.kind === "add" ? "inset-x-0 mx-auto short:inset-y-0 short:my-auto short:h-fit" : "right-0 short:bottom-0"} short:inset-x-auto short:mx-0 short:left-[calc(100%+18px)] short:w-[17rem]`}
                style={{ background: C.card, borderRadius: R.lg, boxShadow: `0 0 0 1px ${C.line}, ${SHADOW.float}` }}>
                <div className="relative overflow-hidden" style={{ borderRadius: R.lg }}>
                  {rows.map((it, i) => {
                    const Icon = it.icon;
                    return (
                      <button key={it.key} role="menuitem" onClick={() => go(it.to)} className="more-row w-full text-left" style={{ background: it.active ? tint(C.accent, 10) : undefined }}>
                        <span className="more-item flex items-center gap-3.5 px-5 py-3.5" style={{ animationDelay: `${40 + i * 45}ms` }}>
                          <Icon size={21} color={C.accent} className="shrink-0" />
                          <span className="flex-1 text-[0.875rem] font-medium" style={{ color: C.ink }}>{it.label}</span>
                          {it.note && <span className="text-[0.6875rem] whitespace-nowrap" style={{ color: C.inkSoft }}>{it.note}</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
              {/* Tail pointing at the button that opened it */}
              <span className="absolute w-3.5 h-3.5 rotate-45 left-[calc(var(--bx)-7px)] bottom-[calc(100%+10px)] short:bottom-auto short:left-[calc(100%+12px)] short:top-[calc(var(--by)-7px)]" style={{ background: C.card, borderRadius: 2 }} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
