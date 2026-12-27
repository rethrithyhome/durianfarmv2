import { useSearchParams } from "react-router-dom";
import {
  Building2, Palette, Coins, Users as UsersIcon, Eye, FileText,
  KeyRound, AlertTriangle, LogOut, ChevronRight, ArrowLeft, Map, Bell, Smartphone,
  DatabaseBackup, ALargeSmall, type LucideIcon,
} from "lucide-react";
import * as api from "@/api";
import { useAuth } from "@/contexts/AuthContext";
import { useUpdateFarmSettings } from "@/hooks/useFarmSettings";
import { can, roleInfo, SCOPED_ROLES } from "@/lib/permissions";
import { C, R, tint } from "@/lib/tokens";
import { FarmInfoSection } from "@/components/settings/FarmInfoSection";
import { CurrencySection } from "@/components/settings/CurrencySection";
import { UsersSection } from "@/components/settings/UsersSection";
import { VisibilitySection } from "@/components/settings/VisibilitySection";
import { DangerSection } from "@/components/settings/DangerSection";
import { BackupSection } from "@/components/settings/BackupSection";
import { ThemePicker } from "@/components/settings/ThemePicker";
import { TextSizePicker } from "@/components/settings/TextSizePicker";
import { DarkModeToggle } from "@/components/settings/DarkModeToggle";
import { PasswordCard } from "@/components/settings/PasswordCard";
import { NotificationSettings } from "@/components/settings/NotificationSettings";
import { ReportsHub } from "@/components/settings/ReportsHub";
import { InstallAppCard } from "@/components/ui/InstallApp";
import type { FarmSettings, Role } from "@/types/domain";
import { useConfirm } from "@/components/ui/ConfirmDialog";

type SectionKey = "backup" | "install" | "farm" | "theme" | "textsize" | "currency" | "users" | "visibility" | "plots" | "password" | "notifications" | "reports" | "danger";

interface SectionDef {
  key: SectionKey;
  label: string;
  desc: string;
  icon: LucideIcon;
  show: boolean;
  tone?: string;
}

// `wide`: on tablets and computers the farm group stands beside the other two.
const GROUPS: { title: string; keys: SectionKey[]; wide: string }[] = [
  { title: "គណនី និងទូរស័ព្ទនេះ", keys: ["textsize", "password", "notifications", "install", "plots"], wide: "tablet:col-start-1" },
  { title: "ចម្ការ", keys: ["farm", "theme", "currency", "users", "visibility"], wide: "tablet:col-start-2 tablet:row-start-2 tablet:row-span-2" },
  { title: "ទិន្នន័យ", keys: ["reports", "backup", "danger"], wide: "tablet:col-start-1" },
];

export function SettingsPage({ role, farm }: { role: Role; farm: FarmSettings }) {
  const confirm = useConfirm();
  const { profile } = useAuth();
  const updateFarmM = useUpdateFarmSettings();
  // The open section lives in the URL, so going back from a report opened
  // inside a section (e.g. Reports) lands in that section again.
  const [params, setParams] = useSearchParams();
  const open = params.get("s") as SectionKey | null;
  const setOpen = (k: SectionKey | null) => setParams(k ? { s: k } : {});

  const allSections: SectionDef[] = [
    { key: "install", label: "ដំឡើង App លើទូរស័ព្ទ", desc: "បន្ថែម icon ទៅអេក្រង់ដើម", icon: Smartphone, show: true },
    { key: "farm", label: "ព័ត៌មានចម្ការ", desc: "ឈ្មោះ, Logo, PIN", icon: Building2, show: true },
    { key: "theme", label: "ពណ៌ Interface", desc: "រចនាបថពណ៌សម្រាប់ទាំងចម្ការ", icon: Palette, show: can(role, "settings") },
    { key: "textsize", label: "ទំហំអក្សរ និងមុខងងឹត", desc: "សម្រាប់ទូរស័ព្ទនេះប៉ុណ្ណោះ", icon: ALargeSmall, show: true },
    { key: "currency", label: "រូបិយប័ណ្ណ & ខួបប្រាក់ឈ្នួល", desc: "អត្រាប្តូរប្រាក់, ថ្ងៃចាប់ផ្តើមខួប", icon: Coins, show: can(role, "settings") },
    { key: "users", label: "អ្នកប្រើប្រាស់ប្រព័ន្ធ", desc: "បន្ថែម និងកំណត់តួនាទី", icon: UsersIcon, show: can(role, "viewUsers") },
    { key: "visibility", label: "ការបង្ហាញតាមតួនាទី", desc: "កំណត់អ្វីដែលនីមួយៗឃើញ", icon: Eye, show: can(role, "manageVisibility") },
    { key: "plots", label: "តំបន់ដែលអ្នកគ្រប់គ្រង", desc: "ចម្រៀកដែលបានចាត់តាំង", icon: Map, show: SCOPED_ROLES.includes(role) },
    { key: "password", label: "ពាក្យសម្ងាត់របស់ខ្ញុំ", desc: "ប្តូរដោយខ្លួនឯង", icon: KeyRound, show: true },
    { key: "notifications", label: "រំលឹកទៅទូរស័ព្ទ", desc: "បំណុល, ថ្ងៃបើកប្រាក់ខែ, ថវិកា — រៀងរាល់ព្រឹក", icon: Bell, show: ["owner", "general_manager", "finance_manager"].includes(role) },
    { key: "reports", label: "របាយការណ៍ទាំងអស់", desc: "ព្រីន, CSV, ប្រវត្តិកែប្រែ", icon: FileText, show: can(role, "viewReports") || can(role, "viewUsers") },
    { key: "backup", label: "បម្រុងទុកទិន្នន័យ (Backup)", desc: "ទាញយកទិន្នន័យទាំងអស់ជា Excel", icon: DatabaseBackup, show: can(role, "resetData") },
    { key: "danger", label: "តំបន់គ្រោះថ្នាក់", desc: "លុបទិន្នន័យទាំងអស់", icon: AlertTriangle, show: can(role, "resetData"), tone: C.red },
  ];
  const sections = allSections.filter((s) => s.show);

  const current = sections.find((s) => s.key === open);

  // Detail view — one section at a time, so the settings screen isn't a
  // single long wall of unrelated controls.
  if (current) {
    return (
      <div className="pt-1 pb-4">
        <button onClick={() => setOpen(null)} className="flex items-center gap-1 min-h-11 text-xs font-medium mb-1" style={{ color: C.greenMid }}>
          <ArrowLeft size={15} /> ត្រឡប់ទៅកំណត់
        </button>
        <div className="flex items-center gap-2.5 mb-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: tint(current.tone ?? C.green, 12) }}>
            <current.icon size={17} color={current.tone ?? C.green} />
          </div>
          <div>
            <div className="text-sm font-bold" style={{ color: current.tone ?? C.green }}>{current.label}</div>
            <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>{current.desc}</div>
          </div>
        </div>

        {open === "install" && <InstallAppCard />}
        {open === "farm" && <FarmInfoSection role={role} farm={farm} />}
        {open === "theme" && <ThemePicker current={farm.theme} onChange={(key) => updateFarmM.mutate({ theme: key })} />}
        {open === "textsize" && <><DarkModeToggle /><TextSizePicker /></>}
        {open === "currency" && <CurrencySection farm={farm} />}
        {open === "users" && <UsersSection role={role} />}
        {open === "visibility" && <VisibilitySection farm={farm} />}
        {open === "password" && <PasswordCard />}
        {open === "notifications" && <NotificationSettings farmId={profile?.farmId ?? undefined} />}
        {open === "reports" && <ReportsHub role={role} />}
        {open === "backup" && <BackupSection farmId={profile?.farmId ?? undefined} />}
        {open === "danger" && <DangerSection />}
        {open === "plots" && profile && (
          <div className="rounded-2xl p-4" style={{ background: C.card, border: `1px solid ${C.line}` }}>
            {profile.plots.length === 0 ? (
              <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>មិនទាន់មានតំបន់កំណត់ទេ</div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {profile.plots.map((p) => (
                  <span key={p} className="rounded-full px-2.5 py-1 text-[0.6875rem] font-medium" style={{ background: tint(C.greenMid, 10), color: C.greenMid }}>{p}</span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  const RoleIcon = roleInfo(role).icon;
  const signOut = async () => { if (await confirm({ title: "ចាកចេញពីគណនី?", message: "អ្នកនឹងត្រូវបញ្ចូល email និងពាក្យសម្ងាត់ម្តងទៀត ដើម្បីចូលប្រើប្រព័ន្ធ។", confirmLabel: "ចាកចេញ", danger: true })) api.signOut(); };

  // Menu view
  return (
    <div className="pt-1 pb-4 space-y-5 tablet:space-y-0 tablet:grid tablet:grid-cols-2 tablet:gap-5 tablet:items-start tablet:grid-rows-[auto_auto_1fr]">
      {profile && (
        <div className="tablet:col-span-2 flex items-center gap-3 rounded-2xl p-3.5" style={{ background: C.card, border: `1px solid ${C.line}` }}>
          <div className="w-12 h-12 rounded-full overflow-hidden flex items-center justify-center shrink-0" style={{ background: C.bgAlt }}>
            {profile.photo ? <img src={profile.photo} alt="" className="w-full h-full object-cover" /> : <RoleIcon size={20} color={C.greenMid} />}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-bold truncate" style={{ color: C.ink }}>{profile.name}</div>
            <div className="text-[0.6875rem] truncate" style={{ color: C.inkSoft }}>{roleInfo(role).label}</div>
          </div>
          <button onClick={signOut} className="shrink-0 min-h-11 flex items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold" style={{ background: tint(C.red, 10), color: C.red }}>
            <LogOut size={15} /> ចាកចេញ
          </button>
        </div>
      )}

      {GROUPS.map((g) => {
        const items = g.keys.map((k) => sections.find((s) => s.key === k)).filter((s) => !!s);
        if (!items.length) return null;
        return (
          <section key={g.title} className={g.wide}>
            <h2 className="text-xs font-bold mb-2 px-1" style={{ color: C.inkSoft }}>{g.title}</h2>
            <div className="overflow-hidden" style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: R.lg }}>
              {items.map((s, i) => {
                const Icon = s.icon;
                return (
                  <button key={s.key} onClick={() => setOpen(s.key)} className="more-row w-full min-h-15 flex items-center gap-3 px-4 py-2.5 text-left" style={{ borderTop: i ? `1px solid ${tint(C.line, 70)}` : undefined }}>
                    <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: tint(s.tone ?? C.accent, 12) }}><Icon size={17} color={s.tone ?? C.accent} /></span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[0.8125rem] font-semibold" style={{ color: s.tone ?? C.ink }}>{s.label}</span>
                      <span className="block text-[0.6875rem] truncate" style={{ color: C.inkSoft }}>{s.desc}</span>
                    </span>
                    <ChevronRight size={16} color={C.inkSoft} className="shrink-0" />
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
