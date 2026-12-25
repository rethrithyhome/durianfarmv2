import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import type { FarmSettings, Role, TabKey } from "@/types/domain";
import { useExpenses } from "@/hooks/useExpenses";
import { useSales } from "@/hooks/useSales";
import { currentTabKey, getVisibleTabs } from "@/lib/permissions";
import { C, R, SHADOW, tint } from "@/lib/tokens";

// More than 5 tabs is cramped on a phone: show 4, two either side of a
// round + button, and list the rest in a menu that springs out of it.
const MAX_VISIBLE = 4;

/** Phone menu bar: along the bottom, or down the left side when the phone
 * is held sideways (`short:`). */
export function BottomNav({ role, visibility }: { role: Role; visibility: FarmSettings["visibility"] }) {
  const tabs = getVisibleTabs(role, visibility);
  const location = useLocation();
  const navigate = useNavigate();
  const currentTab = currentTabKey(location.pathname);
  // "closing" keeps the menu on screen while it shrinks back into the button.
  const [more, setMore] = useState<"closed" | "open" | "closing">("closed");
  const open = more === "open";
  const close = () => setMore((m) => (m === "open" ? "closing" : m));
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

  const overflowing = tabs.length > MAX_VISIBLE + 1;
  const primary = overflowing ? tabs.slice(0, MAX_VISIBLE) : tabs;
  const overflow = overflowing ? tabs.slice(MAX_VISIBLE) : [];
  const overflowActive = overflow.some((t) => t.key === currentTab);

  // Unpaid items, shown beside the menu rows they belong to.
  const has = (key: TabKey) => more !== "closed" && overflow.some((t) => t.key === key);
  const expenses = useExpenses(has("expenses")).data;
  const sales = useSales(has("sales")).data;
  const unpaid: Partial<Record<TabKey, number>> = {
    expenses: expenses?.filter((e) => !e.paid).length,
    sales: sales?.filter((s) => !s.paid).length,
  };

  const go = (key: TabKey) => { navigate(key === "home" ? "/" : `/${key}`); close(); };

  const tabButton = (it: (typeof tabs)[number]) => {
    const Icon = it.icon;
    const active = currentTab === it.key;
    return (
      <button key={it.key} onClick={() => go(it.key)} aria-current={active ? "page" : undefined} className="flex-1 min-w-0 flex flex-col items-center gap-1 py-1.5 short:justify-center" style={{ color: active ? C.accent : C.inkSoft }}>
        <Icon size={20} strokeWidth={active ? 2.4 : 1.9} />
        <span className={`text-[0.5625rem] whitespace-nowrap ${active ? "font-bold" : "font-medium"}`}>{it.label}</span>
      </button>
    );
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-30 flex justify-center no-print lg:hidden short:top-0 short:right-auto short:items-center short:pl-[env(safe-area-inset-left)]">
      {more !== "closed" && <div className={`fixed inset-0 ${open ? "more-dim" : "more-dim-out"}`} style={{ background: "rgba(20,26,18,0.3)" }} onClick={close} />}
      <div className="relative w-full max-w-md px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] short:w-[84px] short:h-full short:px-2.5 short:pt-2.5 short:pb-[max(10px,env(safe-area-inset-bottom))]">
        <div className="relative flex items-center px-1.5 py-1.5 short:flex-col short:items-stretch short:h-full" style={{ background: C.card, borderRadius: R.lg, boxShadow: `0 0 0 1px ${C.line}, 0 0 0 5px ${tint(C.card, 55)}, ${SHADOW.float}` }}>
          {overflowing ? (
            <>
              {primary.slice(0, 2).map(tabButton)}
              <button onClick={() => (open ? close() : setMore("open"))} aria-label="ម៉ឺនុយបន្ថែម" aria-expanded={open} aria-haspopup="menu"
                className="shrink-0 w-12 h-12 mx-1.5 short:mx-auto short:my-1 rounded-full flex items-center justify-center"
                style={{ background: C.accent, color: C.onAccent, boxShadow: `0 4px 12px ${tint(C.accent, 40)}${overflowActive ? `, 0 0 0 3px ${tint(C.accent, 25)}` : ""}` }}>
                <Plus size={24} strokeWidth={2.4} className="transition-transform duration-200" style={{ transform: open ? "rotate(45deg)" : undefined }} />
              </button>
              {primary.slice(2).map(tabButton)}
            </>
          ) : primary.map(tabButton)}

          {more !== "closed" && (
            <div role="menu" className={`${open ? "more-pop" : "more-pop-out"} absolute inset-x-0 mx-auto bottom-[calc(100%+16px)] w-[min(17rem,100%)] short:inset-x-auto short:left-[calc(100%+18px)] short:inset-y-0 short:my-auto short:h-fit short:w-[17rem]`}
              style={{ background: C.card, borderRadius: R.lg, boxShadow: `0 0 0 1px ${C.line}, ${SHADOW.float}` }}>
              {/* Tail pointing at the button */}
              <span className="absolute w-3.5 h-3.5 rotate-45 left-1/2 -ml-[7px] -bottom-[6px] short:left-[-6px] short:ml-0 short:bottom-auto short:top-1/2 short:-mt-[7px]" style={{ background: C.card, borderRadius: 2 }} />
              <div className="relative overflow-hidden" style={{ borderRadius: R.lg }}>
                {overflow.map((it, i) => {
                  const Icon = it.icon;
                  const active = currentTab === it.key;
                  const n = unpaid[it.key];
                  return (
                    <button key={it.key} role="menuitem" onClick={() => go(it.key)} className="more-row w-full text-left" style={{ background: active ? tint(C.accent, 10) : undefined }}>
                      <span className="more-item flex items-center gap-3.5 px-5 py-3.5" style={{ animationDelay: `${40 + i * 45}ms` }}>
                        <Icon size={21} color={C.accent} className="shrink-0" />
                        <span className="flex-1 text-[0.875rem] font-medium" style={{ color: C.ink }}>{it.label}</span>
                        {!!n && <span className="text-[0.6875rem] whitespace-nowrap" style={{ color: C.inkSoft }}>ជំពាក់ {n}</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
