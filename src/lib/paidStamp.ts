// "ទូទាត់រួច / PAID" stamp for receipt photos. Everything runs in the
// browser on a <canvas>: the photo is resized for sending (Telegram etc.)
// and a red, slightly worn rubber stamp with the farm logo is drawn on it.
// Nothing is uploaded.

import { KH_MONTHS } from "@/lib/format";

export type StampPos = "br" | "bl" | "tr" | "tl" | "c";
/** Where the stamp goes unless the user moves it. */
export const DEFAULT_STAMP_POS: StampPos = "c";
export const STAMP_POSITIONS: { key: StampPos; label: string }[] = [
  { key: "c", label: "◉" }, { key: "br", label: "↘" }, { key: "bl", label: "↙" }, { key: "tr", label: "↗" }, { key: "tl", label: "↖" },
];

export interface StampStyle {
  date: string;        // YYYY-MM-DD
  farmName: string;
  logo: HTMLImageElement | null;
}

const RED = "#B3121A";
const FONT = "'Kantumruy Pro', sans-serif";
const KH_DIGITS = "០១២៣៤៥៦៧៨៩";

export const khmerDigits = (s: string) => s.replace(/\d/g, (c) => KH_DIGITS[Number(c)]);
export const stampDateLabel = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return khmerDigits(`${d} ${KH_MONTHS[m - 1]} ${y}`);
};

/** Make sure the Khmer font is ready before drawing text on canvas. */
export async function ensureStampFont(): Promise<void> {
  try {
    await Promise.all([
      document.fonts.load(`800 40px ${FONT}`, "ទូទាត់រួច PAID"),
      document.fonts.load(`600 40px ${FONT}`, "១២ ធ្នូ"),
    ]);
  } catch { /* draw with the fallback font */ }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous"; // the logo may live in Supabase Storage
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** The farm's logo, or the built-in one, or null if neither loads. */
export async function loadStampLogo(url: string | null | undefined): Promise<HTMLImageElement | null> {
  for (const src of [url, "/farm-logo.png"]) {
    if (!src) continue;
    try { return await loadImage(src); } catch { /* try the next */ }
  }
  return null;
}

export function fileToImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  return loadImage(url).finally(() => URL.revokeObjectURL(url));
}

/** Small seeded RNG so the worn-ink pattern is the same in preview and download. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxW: number) {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (s > 6 && ctx.measureText(text).width > maxW) { s -= 1; ctx.font = `${weight} ${s}px ${FONT}`; }
  return s;
}

/** Draws the stamp (unrotated) on its own canvas, `width` px wide. */
export function renderStamp(style: StampStyle, width: number, seed = 7): HTMLCanvasElement {
  const W = Math.round(width), H = Math.round(width * 0.54);
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  const pad = W * 0.03;

  // Frame: thick outer border + thin inner border.
  ctx.strokeStyle = RED;
  ctx.lineWidth = W * 0.02;
  roundRect(ctx, pad, pad, W - 2 * pad, H - 2 * pad, H * 0.12);
  ctx.stroke();
  ctx.lineWidth = W * 0.007;
  const inset = pad + W * 0.022;
  roundRect(ctx, inset, inset, W - 2 * inset, H - 2 * inset, H * 0.08);
  ctx.stroke();

  // Text block on the right.
  const r = (H - 2 * inset) * 0.34;           // logo radius
  const cx = inset + W * 0.02 + r + W * 0.015; // logo centre
  const cy = H / 2;
  const textX = cx + r + W * 0.04;
  const textW = W - inset - W * 0.03 - textX;
  const mid = textX + textW / 2;
  ctx.fillStyle = RED;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Khmer glyphs reach well above and below the em box, so the lines are
  // spaced generously and kept clear of the frame.
  fitText(ctx, "ទូទាត់រួច", 800, H * 0.14, textW);
  ctx.fillText("ទូទាត់រួច", mid, H * 0.25);
  fitText(ctx, "PAID", 800, H * 0.25, textW);
  ctx.fillText("PAID", mid, H * 0.47);
  ctx.fillRect(textX + textW * 0.08, H * 0.6, textW * 0.84, Math.max(1, W * 0.004));
  fitText(ctx, stampDateLabel(style.date), 700, H * 0.095, textW);
  ctx.fillText(stampDateLabel(style.date), mid, H * 0.69);
  if (style.farmName) {
    fitText(ctx, style.farmName, 600, H * 0.068, textW);
    ctx.fillText(style.farmName, mid, H * 0.8);
  }

  // Logo in a red ring on the left. It keeps its colours but is printed
  // like ink: a little faded and soft, then worn together with the rest.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  if (style.logo) {
    const lw = style.logo.naturalWidth || style.logo.width, lh = style.logo.naturalHeight || style.logo.height;
    const s = (2 * r) / Math.min(lw, lh);
    ctx.globalAlpha = 0.85;
    ctx.filter = `saturate(0.8) contrast(1.1) blur(${Math.max(0.4, W * 0.0012)}px)`;
    ctx.drawImage(style.logo, cx - (lw * s) / 2, cy - (lh * s) / 2, lw * s, lh * s);
    ctx.filter = "none";
    // A light red wash ties the logo to the stamp's ink.
    ctx.globalAlpha = 0.16;
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = RED;
    ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  } else {
    ctx.fillStyle = RED;
    ctx.font = `800 ${r * 1.2}px ${FONT}`;
    ctx.fillText("✓", cx, cy);
  }
  ctx.restore();
  ctx.strokeStyle = RED;
  ctx.lineWidth = W * 0.012;
  ctx.beginPath();
  ctx.arc(cx, cy, r + W * 0.006, 0, Math.PI * 2);
  ctx.stroke();

  // Worn ink over everything, logo included: random specks knocked out,
  // plus a few faint streaks like uneven pressure.
  const rand = rng(seed);
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 650; i++) {
    ctx.globalAlpha = 0.15 + rand() * 0.45;
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * H, W * (0.0015 + rand() * 0.004), 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 6; i++) {
    ctx.globalAlpha = 0.06 + rand() * 0.08;
    ctx.fillRect(rand() * W, 0, W * (0.01 + rand() * 0.03), H);
  }
  ctx.restore();

  return c;
}

/**
 * Resizes `img` so its long side is at most `maxDim`, stamps it at `pos`
 * and returns a JPEG. ~1600px at q0.82 keeps receipt text sharp while
 * staying a few hundred KB.
 */
export async function stampPhoto(
  img: HTMLImageElement, style: StampStyle, pos: StampPos,
  { maxDim = 1600, quality = 0.82, seed = 7 }: { maxDim?: number; quality?: number; seed?: number } = {},
): Promise<Blob> {
  let w = img.naturalWidth, h = img.naturalHeight;
  const k = Math.min(1, maxDim / Math.max(w, h));
  w = Math.round(w * k); h = Math.round(h * k);
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  const stampW = Math.min(w * 0.6, Math.max(Math.min(w, h) * 0.46, 220));
  const stamp = renderStamp(style, stampW, seed);
  const angle = (-9 + ((seed % 5) - 2)) * (Math.PI / 180);
  const m = Math.min(w, h) * 0.05;
  // Half the rotated bounding box, to keep the stamp inside the photo.
  const bw = (Math.abs(Math.cos(angle)) * stamp.width + Math.abs(Math.sin(angle)) * stamp.height) / 2;
  const bh = (Math.abs(Math.sin(angle)) * stamp.width + Math.abs(Math.cos(angle)) * stamp.height) / 2;
  const x = pos === "c" ? w / 2 : pos.endsWith("l") ? m + bw : w - m - bw;
  const y = pos === "c" ? h / 2 : pos.startsWith("t") ? m + bh : h - m - bh;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = 0.97;
  ctx.globalCompositeOperation = "multiply"; // ink sits "in" the paper
  ctx.drawImage(stamp, -stamp.width / 2, -stamp.height / 2);
  ctx.restore();

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("encode failed"))), "image/jpeg", quality));
}
