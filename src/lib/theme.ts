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
  swatch: string[];      // the source palette, shown in the theme picker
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
  /** Primary gradient (nav bar, main buttons). White text sits on it in
   * both modes, so the dark-mode version uses mid tones, not the light
   * dark-mode accents. */
  gradient: (dark: boolean) => string;
  /** Highlight drawn on top of the gradient, e.g. the active nav icon. */
  onGradient: string;
  /** Signature colour, [light, dark]: the round menu button and icons. */
  accent: [string, string];
  /** Subtle background texture drawn behind every page. */
  pattern: (c: ThemeColors, dark: boolean) => string;
}

export type MarkStyle = "leaf" | "circle" | "hex" | "sprout";

const KANTUMRUY = "https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@400;500;600;700;800&display=swap";
const BATTAMBANG = "https://fonts.googleapis.com/css2?family=Battambang:wght@400;700;900&display=swap";
const KANTUMRUY_LIGHT = "https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@300;400;500;600;700&display=swap";

/** Inline SVG → CSS url(). */
const svg = (body: string, w: number, h: number) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${body}</svg>`)}")`;

export const THEMES: Record<string, ThemeDef> = {
  // Emerald and ripe gold — deep green, sage, wood brown and bright
  // yellow, with a faint scatter of durian "thorns" in the background.
  durian: {
    key: "durian",
    label: "បៃតងមរកត",
    tagline: "បៃតងចាស់ និងលឿងទុំ · ស្រស់ កក់ក្តៅ",
    swatch: ["#6D9773", "#0C3B2E", "#BB8A52", "#FFBA00"],
    colors: {
      bg: "#EFF2EC", bgAlt: "#E1E8DE", card: "#FFFFFF", ink: "#10261E", inkSoft: "#4B6055",
      green: "#0C3B2E", greenMid: "#44704C", gold: "#FFBA00", goldDeep: "#8A5B1D",
      brown: "#7D5930", red: "#B0412D", blue: "#2F6F80", line: "#CBD7C9",
    },
    colorsDark: {
      bg: "#07241C", bgAlt: "#0A2E24", card: "#0C3B2E", ink: "#F1F5EE", inkSoft: "#AFC8B4",
      green: "#A5CDAA", greenMid: "#86B38D", gold: "#FFBA00", goldDeep: "#E3B27A",
      brown: "#D0A271", red: "#F39A88", blue: "#86C0CF", line: "#1C5341",
    },
    font: "'Kantumruy Pro', sans-serif", fontUrl: KANTUMRUY, headingWeight: 800,
    radius: "1rem", radiusLg: "1.5rem",
    shadow: "0 1px 2px rgba(12,59,46,0.06)", shadowLg: "0 8px 30px rgba(12,59,46,0.18)",
    mark: "leaf",
    gradient: (dark) => dark ? "linear-gradient(135deg, #35603F 0%, #4D7856 100%)" : "linear-gradient(135deg, #0C3B2E 0%, #44704C 100%)",
    onGradient: "#FFBA00",
    accent: ["#2F7145", "#86B38D"],
    pattern: (c, dark) => svg(
      `<g fill='${c.goldDeep}' fill-opacity='${dark ? 0.07 : 0.09}'><path d='M14 8l3 6-3 6-3-6z'/><path d='M50 40l3 6-3 6-3-6z'/></g>`, 64, 64),
  },

  // Sky — seven blues from deep sea to pale air. Sharp corners, flat
  // surfaces and a fine survey grid. Amber and red are kept only for
  // "owed" and "spent", which must not look like the blues.
  forest: {
    key: "forest",
    label: "មេឃខៀវ",
    tagline: "ខៀវសមុទ្រ និងផ្ទៃមេឃ · ស្រាល ស្រឡះ",
    swatch: ["#04202E", "#0A3C55", "#0F5E83", "#1786B4", "#4FB3DA", "#98D5EE", "#E1F2FA"],
    colors: {
      bg: "#E1F2FA", bgAlt: "#D0E9F5", card: "#FFFFFF", ink: "#04202E", inkSoft: "#3B5C6E",
      green: "#0A3C55", greenMid: "#0F5E83", gold: "#4FB3DA", goldDeep: "#935600",
      brown: "#7A5320", red: "#B63932", blue: "#106C96", line: "#B4DCEE",
    },
    colorsDark: {
      bg: "#04202E", bgAlt: "#072C40", card: "#0A3C55", ink: "#E1F2FA", inkSoft: "#98D5EE",
      green: "#98D5EE", greenMid: "#4FB3DA", gold: "#4FB3DA", goldDeep: "#F5BD6B",
      brown: "#E0B487", red: "#FF9F95", blue: "#98D5EE", line: "#14587A",
    },
    font: "'Kantumruy Pro', sans-serif", fontUrl: KANTUMRUY, headingWeight: 700,
    radius: "0.5rem", radiusLg: "0.75rem",
    shadow: "0 0 0 1px rgba(10,60,85,0.04)", shadowLg: "0 10px 24px -6px rgba(10,60,85,0.30)",
    mark: "hex",
    gradient: (dark) => dark ? "linear-gradient(115deg, #0F5E83 0%, #1478A2 100%)" : "linear-gradient(115deg, #0A3C55 0%, #0F5E83 100%)",
    onGradient: "#98D5EE",
    accent: ["#0F6E9C", "#4FB3DA"],
    pattern: (c, dark) => svg(
      `<path d='M24 0V24H0' fill='none' stroke='${c.greenMid}' stroke-opacity='${dark ? 0.10 : 0.08}' stroke-width='1'/>`, 24, 24),
  },

  // Night blue and flame — cream and oatmeal under deep navy, with
  // burning orange and brick on a faint Khmer krama check.
  soil: {
    key: "soil",
    label: "ខៀវរាត្រី និងអណ្តាតភ្លើង",
    tagline: "ខៀវចាស់ ក្រែម និងទឹកក្រូច · ប្រណិត រឹងមាំ",
    swatch: ["#EEE9DF", "#C9C1B1", "#2C3B4D", "#FFB162", "#A35139", "#1B2632"],
    colors: {
      bg: "#EEE9DF", bgAlt: "#E3DCCF", card: "#FBF9F5", ink: "#1B2632", inkSoft: "#4F5A66",
      green: "#1B2632", greenMid: "#2C3B4D", gold: "#FFB162", goldDeep: "#8C520D",
      brown: "#7A4632", red: "#98492F", blue: "#3A658C", line: "#C9C1B1",
    },
    colorsDark: {
      bg: "#1B2632", bgAlt: "#233040", card: "#2C3B4D", ink: "#EEE9DF", inkSoft: "#C9C1B1",
      green: "#EEE9DF", greenMid: "#A9C3DC", gold: "#FFB162", goldDeep: "#FFB162",
      brown: "#DDB08F", red: "#F2A58F", blue: "#A9C3DC", line: "#42546A",
    },
    font: "'Battambang', 'Kantumruy Pro', serif", fontUrl: BATTAMBANG, headingWeight: 900,
    radius: "0.75rem", radiusLg: "1.1rem",
    shadow: "0 2px 0 rgba(27,38,50,0.08)", shadowLg: "0 12px 28px rgba(27,38,50,0.22)",
    mark: "sprout",
    gradient: (dark) => dark ? "linear-gradient(160deg, #7E3D2B 0%, #A35139 100%)" : "linear-gradient(160deg, #1B2632 0%, #2C3B4D 100%)",
    onGradient: "#FFB162",
    accent: ["#A35139", "#FFB162"],
    pattern: (c, dark) => {
      const o = dark ? 0.045 : 0.03;
      return svg(
        `<g fill-opacity='${o}'><rect x='0' y='0' width='40' height='14' fill='${c.greenMid}'/><rect x='0' y='0' width='14' height='40' fill='${c.greenMid}'/>` +
        `<rect x='0' y='26' width='40' height='3' fill='${c.blue}'/><rect x='26' y='0' width='3' height='40' fill='${c.blue}'/></g>`, 40, 40);
    },
  },

  // Orange and black — pure black and greys lit by one hot orange,
  // soft pill shapes and a warm glow at the top of the page.
  sunset: {
    key: "sunset",
    label: "ទឹកក្រូច និងខ្មៅ",
    tagline: "ទឹកក្រូចភ្លើង ខ្មៅ និងប្រផេះ · ទំនើប ដិតច្បាស់",
    swatch: ["#E85002", "#000000", "#C10801", "#D9C3AB", "#A7A7A7", "#646464", "#333333"],
    colors: {
      bg: "#F9F9F9", bgAlt: "#EDEDED", card: "#FFFFFF", ink: "#000000", inkSoft: "#5C5C5C",
      green: "#000000", greenMid: "#333333", gold: "#E85002", goldDeep: "#BC4200",
      brown: "#7A3A14", red: "#C10801", blue: "#3D6A8A", line: "#D9D9D9",
    },
    colorsDark: {
      bg: "#000000", bgAlt: "#171717", card: "#212121", ink: "#F9F9F9", inkSoft: "#A7A7A7",
      green: "#F9F9F9", greenMid: "#D9C3AB", gold: "#F16001", goldDeep: "#FF8A3D",
      brown: "#D9C3AB", red: "#FF7A6B", blue: "#9DBBD0", line: "#3A3A3A",
    },
    font: "'Kantumruy Pro', sans-serif", fontUrl: KANTUMRUY_LIGHT, headingWeight: 600,
    radius: "1.25rem", radiusLg: "1.75rem",
    shadow: "0 2px 10px rgba(0,0,0,0.06)", shadowLg: "0 16px 40px rgba(0,0,0,0.22)",
    mark: "circle",
    gradient: () => "linear-gradient(120deg, #000000 0%, #C10801 45%, #E85002 105%)",
    onGradient: "#FFE3C2",
    accent: ["#D04400", "#FF7A2E"],
    pattern: (c, dark) => `radial-gradient(120% 55% at 50% -10%, color-mix(in srgb, ${c.gold} ${dark ? 14 : 28}%, transparent), transparent 70%)`,
  },
};

/** Paid / owed colours, shared by all themes. */
const STATUS = {
  light: { paid: "#0B7A3B", owed: "#C62814" },
  dark: { paid: "#5FE08F", owed: "#FF9C85" },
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
  const status = dark ? STATUS.dark : STATUS.light;
  root.style.setProperty("--c-paid", status.paid);
  root.style.setProperty("--c-owed", status.owed);
  root.style.setProperty("--light-paid", STATUS.light.paid);
  root.style.setProperty("--light-owed", STATUS.light.owed);
  root.style.setProperty("--c-accent", t.accent[dark ? 1 : 0]);
  root.style.setProperty("--c-onAccent", dark ? palette.bg : "#FFFFFF");
  ensureFont(t.fontUrl);
  root.style.setProperty("--font-app", t.font);
  root.style.setProperty("--font-heading-weight", String(t.headingWeight));
  root.style.setProperty("--r-base", t.radius);
  root.style.setProperty("--r-lg", t.radiusLg);
  root.style.setProperty("--shadow-card", t.shadow);
  root.style.setProperty("--shadow-float", t.shadowLg);
  root.style.setProperty("--grad-primary", t.gradient(dark));
  root.style.setProperty("--c-onGradient", t.onGradient);
  // Paper is always white: PDFs and prints use the light palette even in
  // dark mode (see index.css).
  (Object.keys(t.colors) as (keyof ThemeColors)[]).forEach((k) => {
    root.style.setProperty(`--light-${k}`, t.colors[k]);
  });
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
