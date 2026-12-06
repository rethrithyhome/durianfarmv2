export interface ThemeColors {
  bg: string; bgAlt: string; card: string; ink: string; inkSoft: string;
  green: string; greenMid: string; gold: string; goldDeep: string;
  brown: string; red: string; blue: string; line: string;
}

/** A theme is a complete design preset, not just a palette — it also
 * carries typography, corner rounding, shadow depth and a decorative
 * mark, so switching theme visibly changes the personality of the UI. */
/** A theme is a complete design preset, not just a palette — it also
 * carries typography, corner rounding, shadow depth, a background
 * pattern, a gradient style and a decorative mark, so switching theme
 * visibly changes the personality of the whole UI. */
export interface ThemeDef {
  key: string;
  label: string;
  tagline: string;
  swatch: [string, string, string];
  colors: ThemeColors;
  colorsDark: ThemeColors;
  font: string;          // CSS font-family stack
  fontUrl: string;       // Google Fonts URL to load on demand
  headingWeight: number;
  radius: string;        // base corner radius for cards/controls
  radiusLg: string;      // larger radius for sheets/hero cards
  shadow: string;        // resting elevation for cards
  shadowLg: string;      // elevation for floating surfaces
  mark: MarkStyle;       // decorative logo treatment
  /** Primary gradient (nav bar, main buttons) built from the palette. */
  gradient: (c: ThemeColors) => string;
  /** Subtle background texture drawn behind every page. */
  pattern: (c: ThemeColors, dark: boolean) => string;
}

export type MarkStyle = "leaf" | "circle" | "hex" | "sprout";

const KANTUMRUY = "https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@400;500;600;700;800&display=swap";
const NOTO = "https://fonts.googleapis.com/css2?family=Noto+Sans+Khmer:wght@400;500;600;700;800&display=swap";
const BATTAMBANG = "https://fonts.googleapis.com/css2?family=Battambang:wght@400;700;900&display=swap";
const KANTUMRUY_LIGHT = "https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@300;400;500;600;700&display=swap";

/** Inline SVG → CSS url(). */
const svg = (body: string, w: number, h: number) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${body}</svg>`)}")`;

export const THEMES: Record<string, ThemeDef> = {
  // Classic farm — warm cream, deep durian-leaf green and ripe gold,
  // with a faint scatter of durian "thorns" in the background.
  durian: {
    key: "durian",
    label: "ស្លឹកទុរេន",
    tagline: "បៃតងស្លឹក និងមាសទុំ · បុរាណ កក់ក្តៅ",
    swatch: ["#1F3A2E", "#3D6B4F", "#D9A441"],
    colors: {
      bg: "#F7F3E7", bgAlt: "#EFE7D3", card: "#FFFFFF", ink: "#28321F", inkSoft: "#5B6650",
      green: "#1F3A2E", greenMid: "#3D6B4F", gold: "#D9A441", goldDeep: "#B9832C",
      brown: "#6B4A2F", red: "#B54B3A", blue: "#3E7C8C", line: "#E3D9BE",
    },
    colorsDark: {
      bg: "#12160F", bgAlt: "#1A2016", card: "#1F2A1B", ink: "#F1F4EC", inkSoft: "#A9B79E",
      green: "#6FCF97", greenMid: "#4E9A6C", gold: "#E8BE6C", goldDeep: "#D9A441",
      brown: "#B08968", red: "#E0685A", blue: "#6FB2C4", line: "#2C362A",
    },
    font: "'Kantumruy Pro', sans-serif", fontUrl: KANTUMRUY, headingWeight: 800,
    radius: "1rem", radiusLg: "1.5rem",
    shadow: "0 1px 2px rgba(31,58,46,0.06)", shadowLg: "0 8px 30px rgba(31,58,46,0.18)",
    mark: "leaf",
    gradient: (c) => `linear-gradient(135deg, ${c.green} 0%, ${c.greenMid} 100%)`,
    pattern: (c, dark) => svg(
      `<g fill='${c.goldDeep}' fill-opacity='${dark ? 0.07 : 0.09}'><path d='M14 8l3 6-3 6-3-6z'/><path d='M50 40l3 6-3 6-3-6z'/></g>`, 64, 64),
  },

  // Tropical rainforest — cool mint, deep teal and fresh lime. Sharp
  // corners, flat surfaces and a fine survey grid: crisp and modern.
  forest: {
    key: "forest",
    label: "ព្រៃត្រូពិច",
    tagline: "បៃតងខៀវ និងស្លឹកខ្ចី · ទំនើប មុតស្រួច",
    swatch: ["#0B3B3C", "#0F7A68", "#A8C83A"],
    colors: {
      bg: "#EEF5F2", bgAlt: "#DDEBE5", card: "#FFFFFF", ink: "#0F2624", inkSoft: "#4A625D",
      green: "#0B3B3C", greenMid: "#0F7A68", gold: "#A8C83A", goldDeep: "#6F8F14",
      brown: "#3E5A4F", red: "#C2423B", blue: "#1F6F8B", line: "#CFE0D9",
    },
    colorsDark: {
      bg: "#071413", bgAlt: "#0D1E1C", card: "#112624", ink: "#E6F4F0", inkSoft: "#8FB3AA",
      green: "#4FD1B0", greenMid: "#22A38A", gold: "#C8E35E", goldDeep: "#A8C83A",
      brown: "#8DB0A3", red: "#EE7B70", blue: "#5DB5D3", line: "#1D3532",
    },
    font: "'Noto Sans Khmer', 'Kantumruy Pro', sans-serif", fontUrl: NOTO, headingWeight: 700,
    radius: "0.5rem", radiusLg: "0.75rem",
    shadow: "0 0 0 1px rgba(11,59,60,0.04)", shadowLg: "0 10px 24px -6px rgba(11,59,60,0.30)",
    mark: "hex",
    gradient: (c) => `linear-gradient(115deg, ${c.green} 0%, ${c.greenMid} 70%, ${c.goldDeep} 140%)`,
    pattern: (c, dark) => svg(
      `<path d='M24 0V24H0' fill='none' stroke='${c.greenMid}' stroke-opacity='${dark ? 0.10 : 0.08}' stroke-width='1'/>`, 24, 24),
  },

  // Rice-field earth — clay, terracotta and harvest gold on a faint
  // Khmer krama check. Traditional serif type, solid and homely.
  soil: {
    key: "soil",
    label: "ក្រមាដីស្រែ",
    tagline: "ដីឥដ្ឋ និងក្រមាខ្មែរ · ប្រពៃណី រឹងមាំ",
    swatch: ["#6B2E1F", "#B5532F", "#E0A33A"],
    colors: {
      bg: "#FBF3EA", bgAlt: "#F3E3D0", card: "#FFFCF8", ink: "#3A2118", inkSoft: "#755747",
      green: "#6B2E1F", greenMid: "#B5532F", gold: "#E0A33A", goldDeep: "#B07A1F",
      brown: "#7A4A2C", red: "#B23A2A", blue: "#33658A", line: "#EBD5BE",
    },
    colorsDark: {
      bg: "#170E0A", bgAlt: "#21140E", card: "#2A1A12", ink: "#F7EBDF", inkSoft: "#C9A68D",
      green: "#F08A5D", greenMid: "#D0643C", gold: "#EDBA5C", goldDeep: "#E0A33A",
      brown: "#C38D67", red: "#EA735E", blue: "#7FA9CC", line: "#3A261B",
    },
    font: "'Battambang', 'Kantumruy Pro', serif", fontUrl: BATTAMBANG, headingWeight: 900,
    radius: "0.75rem", radiusLg: "1.1rem",
    shadow: "0 2px 0 rgba(107,46,31,0.08)", shadowLg: "0 12px 28px rgba(107,46,31,0.22)",
    mark: "sprout",
    gradient: (c) => `linear-gradient(160deg, ${c.green} 0%, ${c.greenMid} 100%)`,
    pattern: (c, dark) => {
      const o = dark ? 0.045 : 0.03;
      return svg(
        `<g fill-opacity='${o}'><rect x='0' y='0' width='40' height='14' fill='${c.greenMid}'/><rect x='0' y='0' width='14' height='40' fill='${c.greenMid}'/>` +
        `<rect x='0' y='26' width='40' height='3' fill='${c.blue}'/><rect x='26' y='0' width='3' height='40' fill='${c.blue}'/></g>`, 40, 40);
    },
  },

  // Sunrise over the orchard — dusk plum fading into coral and amber,
  // soft pill shapes, light type and a warm glow at the top of the page.
  sunset: {
    key: "sunset",
    label: "ថ្ងៃរះលើចំការ",
    tagline: "ស្វាយព្រលឹម និងផ្កាឈូក · ទន់ភ្លន់ ភ្លឺថ្លា",
    swatch: ["#3D2C5E", "#D4573F", "#F4A259"],
    colors: {
      bg: "#FFF6F1", bgAlt: "#FBE6DC", card: "#FFFFFF", ink: "#2B2140", inkSoft: "#6F6283",
      green: "#3D2C5E", greenMid: "#D4573F", gold: "#F4A259", goldDeep: "#D9822B",
      brown: "#7A4B5C", red: "#C73E4A", blue: "#5A6FB0", line: "#F2DDD3",
    },
    colorsDark: {
      bg: "#140F1D", bgAlt: "#1D1629", card: "#251C33", ink: "#F6EEF7", inkSoft: "#B8A9C9",
      green: "#B9A3F0", greenMid: "#F08A6C", gold: "#F7B977", goldDeep: "#F4A259",
      brown: "#C9A0B0", red: "#F07A84", blue: "#8EA2E8", line: "#33294A",
    },
    font: "'Kantumruy Pro', sans-serif", fontUrl: KANTUMRUY_LIGHT, headingWeight: 600,
    radius: "1.25rem", radiusLg: "1.75rem",
    shadow: "0 2px 10px rgba(61,44,94,0.06)", shadowLg: "0 16px 40px rgba(212,87,63,0.22)",
    mark: "circle",
    gradient: (c) => `linear-gradient(120deg, ${c.green} 0%, ${c.greenMid} 65%, ${c.gold} 120%)`,
    pattern: (c, dark) => `radial-gradient(120% 55% at 50% -10%, color-mix(in srgb, ${c.gold} ${dark ? 14 : 28}%, transparent), transparent 70%)`,
  },
};

export const DEFAULT_THEME = "durian";

const loadedFonts = new Set<string>();
export function ensureFont(url: string) {
  if (loadedFonts.has(url)) return;
  loadedFonts.add(url);
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = url;
  document.head.appendChild(link);
}

/** Applies a theme by writing CSS custom properties, so every component
 * reading from `C` / `--r-*` updates instantly without re-rendering. */
export function applyThemeVars(themeKey: string, dark = false) {
  const t = THEMES[themeKey] ?? THEMES[DEFAULT_THEME];
  const palette = dark ? t.colorsDark : t.colors;
  const root = document.documentElement;
  (Object.keys(palette) as (keyof ThemeColors)[]).forEach((k) => {
    root.style.setProperty(`--c-${k}`, palette[k]);
  });
  ensureFont(t.fontUrl);
  root.style.setProperty("--font-app", t.font);
  root.style.setProperty("--font-heading-weight", String(t.headingWeight));
  root.style.setProperty("--r-base", t.radius);
  root.style.setProperty("--r-lg", t.radiusLg);
  root.style.setProperty("--shadow-card", t.shadow);
  root.style.setProperty("--shadow-float", t.shadowLg);
  // Dark palettes use light, glowing accents for text; white labels on a
  // gradient built from those would be unreadable, so deepen them first.
  const deepen = (c: string, pct: number) => `color-mix(in srgb, ${c} ${pct}%, #000)`;
  const gradPalette = dark
    ? { ...palette, green: deepen(palette.green, 42), greenMid: deepen(palette.greenMid, 55), gold: deepen(palette.gold, 60), goldDeep: deepen(palette.goldDeep, 55) }
    : palette;
  root.style.setProperty("--grad-primary", t.gradient(gradPalette));
  root.style.setProperty("--bg-pattern", t.pattern(palette, dark));
  // Tailwind's rounded-xl / rounded-2xl / rounded-3xl read these, so
  // utility-class corners follow the theme too, not just R.base/R.lg.
  const scale = parseFloat(t.radius) / 1; // 1rem is the reference theme
  root.style.setProperty("--radius-lg", `${(0.5 * scale).toFixed(3)}rem`);
  root.style.setProperty("--radius-xl", `${(0.75 * scale).toFixed(3)}rem`);
  root.style.setProperty("--radius-2xl", `${(1 * scale).toFixed(3)}rem`);
  root.style.setProperty("--radius-3xl", `${(1.5 * scale).toFixed(3)}rem`);
  root.style.setProperty("color-scheme", dark ? "dark" : "light");
  // Phone status bar / PWA title bar follows the theme too.
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? palette.bg : palette.green);
}

export function themeDef(key: string): ThemeDef {
  return THEMES[key] ?? THEMES[DEFAULT_THEME];
}
