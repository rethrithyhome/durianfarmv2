import { useEffect } from "react";
import { Check } from "lucide-react";
import { useDarkMode } from "@/contexts/DarkModeContext";
import { THEMES, ensureFont } from "@/lib/theme";
import { C, tint } from "@/lib/tokens";
import { ThemeMark } from "@/components/ui/ThemeMark";

export function ThemePicker({ current, onChange }: { current: string; onChange: (key: string) => void }) {
  const { dark } = useDarkMode();
  // Load every theme's typeface so each preview shows its real lettering.
  useEffect(() => { Object.values(THEMES).forEach((t) => ensureFont(t.fontUrl)); }, []);
  return (
    <div className="space-y-2.5">
      <div className="text-[0.6875rem]" style={{ color: C.inkSoft }}>
        រចនាបថនីមួយៗប្តូរទាំងពណ៌ ពុម្ពអក្សរ ទម្រង់ជ្រុង និងស្រមោល — ចុចដើម្បីមើលភ្លាមៗ
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {Object.values(THEMES).map((t) => {
          const active = current === t.key;
          const c = dark ? t.colorsDark : t.colors;
          return (
            <button
              key={t.key}
              onClick={() => onChange(t.key)}
              className="text-left overflow-hidden"
              style={{
                backgroundColor: c.bg,
                backgroundImage: t.pattern(c, dark),
                border: `2px solid ${active ? t.accent[dark ? 1 : 0] : c.line}`,
                borderRadius: t.radiusLg,
                boxShadow: active ? t.shadowLg : t.shadow,
              }}
            >
              {/* Preview header — uses the theme's own colors and mark */}
              <div className="flex items-center gap-2.5 px-3.5 py-3" style={{ background: t.gradient(dark) }}>
                <ThemeMark style={t.mark} size={30} primary="#fff" accent={t.onGradient} />
                <div className="min-w-0 flex-1">
                  <div className="text-[0.8125rem] truncate" style={{ color: "#fff", fontFamily: t.font, fontWeight: t.headingWeight }}>{t.label}</div>
                  <div className="text-[0.6875rem] truncate" style={{ color: "rgba(255,255,255,0.9)", fontFamily: t.font }}>{t.tagline}</div>
                </div>
                {active && (
                  <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0" style={{ background: "rgba(255,255,255,0.22)" }}>
                    <Check size={13} color="#fff" />
                  </div>
                )}
              </div>

              {/* Preview body — a miniature card and button in that theme */}
              <div className="px-3.5 py-3">
                <div className="p-2.5 mb-2" style={{ background: c.card, border: `1px solid ${c.line}`, borderRadius: t.radius, boxShadow: t.shadow }}>
                  <div className="text-[0.6875rem]" style={{ color: c.inkSoft, fontFamily: t.font }}>ដើមទុរេនសរុប</div>
                  <div className="text-lg leading-tight" style={{ color: c.green, fontFamily: t.font, fontWeight: t.headingWeight }}>128</div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="px-2.5 py-1 text-[0.6875rem]" style={{ background: t.gradient(dark), color: "#fff", borderRadius: t.radius, fontFamily: t.font, fontWeight: 700 }}>
                    រក្សាទុក
                  </div>
                  <div className="px-2.5 py-1 text-[0.6875rem]" style={{ background: tint(c.gold, 30), color: c.goldDeep, borderRadius: t.radius, fontFamily: t.font }}>
                    ធម្មតា
                  </div>
                  <div className="ml-auto flex gap-1">
                    {t.swatch.map((s) => <span key={s} className="w-3.5 h-3.5 rounded-full" style={{ background: s }} />)}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
