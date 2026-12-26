import { isIOS, isStandalone } from "@/lib/install";

/* Handing a finished file (PDF, CSV, Excel, ZIP) to the person.
 *
 * Browsers download it. An iPhone app opened from the Home Screen can't:
 * iOS opens the temporary blob: address in a viewer instead, and sharing
 * from there sends that address (dead for everyone else) along with the
 * file. So there the file itself goes straight to the share sheet. */

let ready: File | null = null;
const listeners = new Set<() => void>();
const setReady = (f: File | null) => { ready = f; listeners.forEach((l) => l()); };

/** The file waiting for a tap, shown by <FileReadySheet>. */
export const fileReady = {
  get: () => ready,
  subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
  clear: () => setReady(null),
};

/** Opens the share sheet with only the file: no title, text or link.
 * False when iOS wants a fresh tap first. */
export async function shareFile(file: File): Promise<boolean> {
  try {
    await navigator.share({ files: [file] });
    return true;
  } catch (err) {
    const name = (err as Error)?.name;
    if (name === "AbortError") return true; // closed by the person
    if (name === "NotAllowedError") return false;
    throw err;
  }
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export async function saveFile(blob: Blob, filename: string): Promise<void> {
  if (isIOS() && isStandalone()) {
    const file = new File([blob], filename, { type: blob.type.split(";")[0] });
    if (navigator.canShare?.({ files: [file] })) {
      // Files that take seconds to build outlive the tap that asked for
      // them, and iOS then refuses to open the sheet: ask for one more.
      if (!(await shareFile(file).catch(() => false))) setReady(file);
      return;
    }
  }
  download(blob, filename);
}
