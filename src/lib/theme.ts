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
  /** Dark mode: quiet, slightly tinted greys in three clear steps (page →
   * inset → card), off-white text and softened accents, so nothing glares
   * at night. Pure black and full-strength colours are avoided. */
  colorsDark: ThemeColors;
  font: string;          // CSS font-family stack
  fontUrl: string;       // Google Fonts URL to load on demand
  headingWeight: number;
  radius: string;        // base corner radius for cards/controls
  radiusLg: string;      // larger radius for sheets/hero cards
  shadow: string;        // resting elevation for cards
  shadowLg: string;      // elevation for floating surfaces
  mark: MarkStyle;       // decorative logo treatment
  /** Fill of every main button. White text sits on it in both modes, so
   * the dark-mode version uses mid tones, not the light accents. */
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

/** The one main-action fill: the signature colour, a touch deeper at the
 * bottom. White text reads on it in both modes. */
const fill = ([top, bottom]: [string, string]) => `linear-gradient(180deg, ${top} 0%, ${bottom} 100%)`;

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
      bg: "#0C1713", bgAlt: "#13231C", card: "#1A2E25", ink: "#E6EDE7", inkSoft: "#A5B9AB",
      green: "#CFE4D2", greenMid: "#8CC499", gold: "#E9B949", goldDeep: "#E5B673", brown: "#D6B490",
      red: "#F2968A", blue: "#8BBFD0", line: "#30493D",
    },
    font: "'Kantumruy Pro', sans-serif", fontUrl: KANTUMRUY, headingWeight: 800,
    radius: "1rem", radiusLg: "1.5rem",
    shadow: "0 1px 2px rgba(12,59,46,0.06)", shadowLg: "0 8px 30px rgba(12,59,46,0.18)",
    mark: "leaf",
    gradient: (dark) => fill(dark ? ["#3A7A50", "#2D6641"] : ["#2F7145", "#255C38"]),
    onGradient: "#FFBA00",
    accent: ["#2F7145", "#7FBF90"],
    pattern: (c, dark) => svg(
      `<g fill='${c.goldDeep}' fill-opacity='${dark ? 0.045 : 0.09}'><path d='M14 8l3 6-3 6-3-6z'/><path d='M50 40l3 6-3 6-3-6z'/></g>`, 64, 64),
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
      bg: "#0A1721", bgAlt: "#11222E", card: "#182E3C", ink: "#E3EDF3", inkSoft: "#A3BBC8",
      green: "#C2E1F0", greenMid: "#72BDE1", gold: "#72BDE1", goldDeep: "#EBBB76", brown: "#DDBB95",
      red: "#F49A90", blue: "#8EC8E5", line: "#2C485A",
    },
    font: "'Kantumruy Pro', sans-serif", fontUrl: KANTUMRUY, headingWeight: 700,
    radius: "0.5rem", radiusLg: "0.75rem",
    shadow: "0 0 0 1px rgba(10,60,85,0.04)", shadowLg: "0 10px 24px -6px rgba(10,60,85,0.30)",
    mark: "hex",
    gradient: (dark) => fill(dark ? ["#1C75A1", "#145D83"] : ["#0F6E9C", "#0B587E"]),
    onGradient: "#98D5EE",
    accent: ["#0D658F", "#66B7DE"],
    pattern: (c, dark) => svg(
      `<path d='M24 0V24H0' fill='none' stroke='${c.greenMid}' stroke-opacity='${dark ? 0.06 : 0.08}' stroke-width='1'/>`, 24, 24),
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
      bg: "#131A23", bgAlt: "#1B2530", card: "#25313E", ink: "#EAE5DB", inkSoft: "#B6B2A9",
      green: "#EFE6D6", greenMid: "#A9C1D8", gold: "#EDAA66", goldDeep: "#EDB37A", brown: "#D9B398",
      red: "#F09E8A", blue: "#A3BFDA", line: "#3C4A5A",
    },
    font: "'Battambang', 'Kantumruy Pro', serif", fontUrl: BATTAMBANG, headingWeight: 900,
    radius: "0.75rem", radiusLg: "1.1rem",
    shadow: "0 2px 0 rgba(27,38,50,0.08)", shadowLg: "0 12px 28px rgba(27,38,50,0.22)",
    mark: "sprout",
    gradient: (dark) => fill(dark ? ["#AE5B42", "#944731"] : ["#A35139", "#8A412C"]),
    onGradient: "#FFB162",
    accent: ["#8F432D", "#F0A860"],
    pattern: (c) => {
      const o = 0.03;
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
      green: "#000000", greenMid: "#333333", gold: "#E85002", goldDeep: "#AB3C00",
      brown: "#7A3A14", red: "#C10801", blue: "#3D6A8A", line: "#D9D9D9",
    },
    colorsDark: {
      bg: "#121110", bgAlt: "#1C1A18", card: "#272423", ink: "#EFEBE7", inkSoft: "#B5ADA6",
      green: "#F3ECE6", greenMid: "#DCC5AC", gold: "#E8712A", goldDeep: "#F3A56E", brown: "#D9C3AB",
      red: "#F5917F", blue: "#A3BDD0", line: "#403B37",
    },
    font: "'Kantumruy Pro', sans-serif", fontUrl: KANTUMRUY_LIGHT, headingWeight: 600,
    radius: "1.25rem", radiusLg: "1.75rem",
    shadow: "0 2px 10px rgba(0,0,0,0.06)", shadowLg: "0 16px 40px rgba(0,0,0,0.22)",
    mark: "circle",
    gradient: (dark) => fill(dark ? ["#C44D12", "#A63D0A"] : ["#D04400", "#B43900"]),
    onGradient: "#FFE3C2",
    accent: ["#B83B00", "#F58A48"],
    pattern: (c, dark) => `radial-gradient(120% 55% at 50% -10%, color-mix(in srgb, ${c.gold} ${dark ? 9 : 28}%, transparent), transparent 70%)`,
  },
};

/** Paid / owed colours, shared by all themes. */
const STATUS = {
  light: { paid: "#096630", owed: "#B4230F" },
  dark: { paid: "#74D199", owed: "#FF9583" },
};

/** Label colours (tree health, care, gender…), shared by all themes.
 * Each reads at 4.5:1 or better on its own pale tint. */
const TONES = {
  light: { green: "#1F6B3F", teal: "#23687C", amber: "#7A5300", orange: "#A3450C", red: "#AE3626", brown: "#6B4A2F", gray: "#566050", pink: "#B01E60" },
  dark: { green: "#7FCB98", teal: "#85BFD0", amber: "#E0B860", orange: "#EDA36B", red: "#F0958A", brown: "#D1AE8C", gray: "#B0BAAA", pink: "#F09DBF" },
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
  Object.entries(TONES.light).forEach(([k, v]) => root.style.setProperty(`--light-t-${k}`, v));
  root.style.setProperty("--light-paid", STATUS.light.paid);
  root.style.setProperty("--light-owed", STATUS.light.owed);
  Object.entries(dark ? TONES.dark : TONES.light).forEach(([k, v]) => root.style.setProperty(`--t-${k}`, v));
  root.style.setProperty("--c-accent", t.accent[dark ? 1 : 0]);
  root.style.setProperty("--c-onAccent", dark ? palette.bg : "#FFFFFF");
  ensureFont(t.fontUrl);
  root.style.setProperty("--font-app", t.font);
  root.style.setProperty("--font-heading-weight", String(t.headingWeight));
  root.style.setProperty("--r-base", t.radius);
  root.style.setProperty("--r-lg", t.radiusLg);
  root.style.setProperty("--shadow-card", dark ? "none" : t.shadow);
  root.style.setProperty("--shadow-float", dark ? "0 10px 30px rgba(0,0,0,0.45)" : t.shadowLg);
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
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", palette.bg);
}

export function themeDef(key: string): ThemeDef {
  return THEMES[key] ?? THEMES[DEFAULT_THEME];
}
