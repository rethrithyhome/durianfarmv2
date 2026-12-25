/** Text size is a per-device preference, like dark mode: eyesight and
 * screen size differ between people on the same farm. All text is sized
 * in rem, so changing the root font size scales every screen; spacing is
 * fixed in px (index.css) so larger text doesn't also inflate the gaps. */
const STORAGE_KEY = "durian-text-size";

export const TEXT_SIZES = [
  { key: "small", label: "តូច", scale: 1 },
  { key: "normal", label: "ធម្មតា", scale: 1.12 },
  { key: "large", label: "ធំ", scale: 1.25 },
  { key: "xlarge", label: "ធំណាស់", scale: 1.4 },
] as const;
export type TextSizeKey = (typeof TEXT_SIZES)[number]["key"];

export function getTextSize(): TextSizeKey {
  const stored = localStorage.getItem(STORAGE_KEY);
  return TEXT_SIZES.find((t) => t.key === stored)?.key ?? "normal";
}

export function applyTextSize(key: TextSizeKey) {
  const scale = TEXT_SIZES.find((t) => t.key === key)?.scale ?? 1;
  document.documentElement.style.fontSize = `${scale * 100}%`;
}

export function saveTextSize(key: TextSizeKey) {
  localStorage.setItem(STORAGE_KEY, key);
  applyTextSize(key);
}
