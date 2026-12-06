export type JsQRFn = (data: Uint8ClampedArray, width: number, height: number) => { data: string } | null;

let jsQRPromise: Promise<JsQRFn> | null = null;

/** Lazily loads the bundled jsQR decoder (its own chunk, so it's not in
 * the main bundle). Bundled rather than fetched from a CDN so scanning
 * keeps working offline in the field once the app has been opened once. */
export function loadJsQR(): Promise<JsQRFn> {
  if (!jsQRPromise) {
    jsQRPromise = import("jsqr")
      .then((m) => m.default as unknown as JsQRFn)
      .catch((err) => { jsQRPromise = null; throw err; });
  }
  return jsQRPromise;
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(message)), ms)),
  ]);
}

function fileToImage(file: File | Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Phone camera photos are often 8-12MP, which makes QR decoding slow.
// A QR code stays readable at far smaller sizes, so shrinking it first
// makes scanning near-instant.
function drawDownscaled(img: HTMLImageElement, maxDim = 1000): ImageData {
  let { width, height } = img;
  if (width > height && width > maxDim) { height = Math.round((height * maxDim) / width); width = maxDim; }
  else if (height > maxDim) { width = Math.round((width * maxDim) / height); height = maxDim; }
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height);
}

export interface DecodeResult { text: string }

/** Decodes a QR code from an image file. Retries once at higher
 * resolution if the code wasn't readable at the smaller size. */
export async function decodeQrFromFile(file: File, onStatus?: (msg: string) => void): Promise<DecodeResult> {
  onStatus?.("កំពុងរៀបចំកម្មវិធីស្កេន...");
  const jsQR = await withTimeout(loadJsQR(), 15000, "ការភ្ជាប់បណ្តាញយឺតពេក សូមព្យាយាមម្តងទៀត");
  onStatus?.("កំពុងវិភាគរូបភាព...");
  const img = await withTimeout(fileToImage(file), 10000, "ផ្ទុករូបភាពមិនបានទេ សូមព្យាយាមម្តងទៀត");
  const small = drawDownscaled(img, 1000);
  let result = jsQR(small.data, small.width, small.height);
  if (!result) {
    const bigger = drawDownscaled(img, 1600);
    result = jsQR(bigger.data, bigger.width, bigger.height);
  }
  if (!result) throw new Error("រកមិនឃើញកូដ QR ក្នុងរូបភាពនេះទេ — សូមថតឲ្យកូដ QR ពេញស៊ុមរូបភាព និងមានពន្លឺគ្រប់គ្រាន់ រួចសាកម្តងទៀត");
  return { text: result.data };
}

/** The URL encoded into each tree's QR code. Scanning it with the
 * phone's normal camera app (no need to open this app first) opens the
 * browser straight to that tree's page. This is the primary, reliable
 * scan path — it works on every phone's built-in camera, not just an
 * in-app scanner. */
export function treeDeepLink(treeId: string): string {
  return `${window.location.origin}/trees/${treeId}?scanned=1`;
}

/** Renders a QR code to a PNG data URL on the device (no network call,
 * so it works offline and prints reliably). */
export async function qrDataUrl(value: string, size = 220): Promise<string> {
  const QR = await import("qrcode");
  return QR.toDataURL(value, { width: size, margin: 1, errorCorrectionLevel: "M" });
}

/**
 * Pulls a tree identifier out of whatever a scanned QR code contained.
 * Supports the current deep-link format, the plain tree code, and the
 * older JSON payload format from earlier versions of this app, so
 * already-printed stickers keep working.
 */
export function extractTreeLookup(text: string): { treeId?: string; code?: string } {
  const trimmed = text.trim();
  try {
    const url = new URL(trimmed);
    const match = url.pathname.match(/\/trees\/([^/]+)/);
    if (match) return { treeId: match[1] };
  } catch {
    // not a URL — fall through
  }
  try {
    const parsed = JSON.parse(trimmed) as { treeId?: string; code?: string };
    if (parsed.treeId || parsed.code) return parsed;
  } catch {
    // not JSON — fall through
  }
  return { code: trimmed };
}
