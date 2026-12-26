import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronRight, Plus, WifiOff } from "lucide-react";
import { C, tint, R, SHADOW } from "@/lib/tokens";
import { DurianMark } from "@/components/ui/DurianMark";
import { roleInfo } from "@/lib/permissions";
import { addActions, litTabKey, orderedTabs } from "@/components/layout/menu";
import type { FarmSettings, Role, UserProfile } from "@/types/domain";

interface Props {
  role: Role;
  visibility: FarmSettings["visibility"];
  farm: FarmSettings;
  profile: UserProfile;
  online: boolean;
  pending: number;
}

export function Sidebar({ role, visibility, farm, profile, online, pending }: Props) {
  const tabs = orderedTabs(role, visibility);
  const lit = litTabKey(useLocation().pathname);
  const ri = roleInfo(role);

  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 shrink-0 h-screen sticky top-0" style={{ background: C.card, borderRight: `1px solid ${C.line}` }}>
      <div className="flex items-center gap-2.5 px-5 py-5">
        {farm.logo ? <img src={farm.logo} alt="logo" className="w-9 h-9 rounded-full object-cover" style={{ border: `1px solid ${C.line}` }} /> : <DurianMark size={36} />}
        <div className="min-w-0">
          <div className="font-extrabold text-sm leading-tight line-clamp-2" style={{ color: C.green }}>{farm.farmName}</div>
          <div className="text-[0.65625rem]" style={{ color: C.inkSoft }}>ប្រព័ន្ធគ្រប់គ្រងចំការ</div>
        </div>
      </div>

      <AddMenu role={role} visibility={visibility} />

      <nav className="flex-1 min-h-0 overflow-y-auto px-3 space-y-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const path = t.key === "home" ? "/" : `/${t.key}`;
          return (
            <Link
              key={t.key}
              to={path}
              aria-current={lit === t.key ? "page" : undefined}
              className={`flex items-center gap-3 px-3 min-h-11 text-sm font-medium transition-colors ${lit === t.key ? "" : "hover:opacity-80"}`}
              style={{ background: lit === t.key ? "var(--grad-primary)" : "transparent", color: lit === t.key ? "#fff" : C.ink, borderRadius: R.base }}
            >
              <Icon size={17} />
              {t.label}
            </Link>
          );
        })}
      </nav>

      {!online && (
        <div className="mx-3 mb-2 rounded-xl px-3 py-2 flex items-center gap-1.5 text-[0.6875rem] font-medium" style={{ background: tint(C.goldDeep, 14), color: C.goldDeep }}>
          <WifiOff size={12} /> គ្មានអ៊ីនធឺណិត{pending > 0 ? ` · ${pending} កំពុងរង់ចាំ` : ""}
        </div>
      )}
      {online && pending > 0 && (
        <div className="mx-3 mb-2 rounded-xl px-3 py-2 text-[0.6875rem] font-medium" style={{ background: tint(C.greenMid, 14), color: C.greenMid }}>
          កំពុងបញ្ជូនទិន្នន័យ {pending}...
        </div>
      )}

      <div className="px-3 pb-4 pt-2" style={{ borderTop: `1px solid ${C.line}` }}>
        <Link to="/settings" aria-label="គណនី និងកំណត់" className="flex items-center gap-2.5 px-2 py-2">
          <div className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center shrink-0" style={{ background: C.bgAlt }}>
            {profile.photo ? <img src={profile.photo} className="w-full h-full object-cover" alt="" /> : <ri.icon size={15} color={C.greenMid} />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold truncate" style={{ color: C.ink }}>{profile.name}</div>
            <div className="text-[0.65625rem] truncate" style={{ color: C.inkSoft }}>{ri.label}</div>
          </div>
          <ChevronRight size={16} color={C.inkSoft} className="shrink-0" />
        </Link>
      </div>
    </aside>
  );
}

/** The wide-screen twin of the phone's ＋ button. */
function AddMenu({ role, visibility }: { role: Role; visibility: FarmSettings["visibility"] }) {
  const actions = addActions(role, visibility);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("pointerdown", onDown); window.removeEventListener("keydown", onKey); };
  }, [open]);
  if (!actions.length) return null;
  return (
    <div ref={ref} className="relative px-3 mb-3">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" className="w-full min-h-11 flex items-center justify-center gap-2 text-sm font-bold" style={{ background: tint(C.accent, 12), color: C.accent, border: `1.5px solid ${tint(C.accent, 45)}`, borderRadius: R.base }}>
        <Plus size={18} strokeWidth={2.5} className="transition-transform duration-200" style={{ transform: open ? "rotate(45deg)" : undefined }} /> បន្ថែមថ្មី
      </button>
      {open && (
        <div role="menu" className="absolute z-20 inset-x-3 top-full mt-1.5 overflow-hidden" style={{ background: C.card, borderRadius: R.base, boxShadow: `0 0 0 1px ${C.line}, ${SHADOW.float}` }}>
          {actions.map((a) => (
            <button key={a.key} role="menuitem" onClick={() => { setOpen(false); navigate(a.to); }} className="w-full min-h-12 flex items-center gap-3 px-4 text-left text-[0.8125rem] font-medium" style={{ color: C.ink }}>
              <a.icon size={18} color={C.accent} className="shrink-0" /> {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
