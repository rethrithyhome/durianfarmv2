/**
 * Saves a printable page area as a PDF file.
 *
 * The page is rendered to an image first (html-to-image) and then laid
 * out on A4 pages (jsPDF). Going through an image keeps Khmer text
 * exactly as the browser draws it — PDF libraries' own text engines
 * can't shape Khmer script correctly. Both libraries are loaded only
 * when someone actually exports.
 */

const CAPTURE_WIDTH = 794; // CSS px ≈ A4 width at 96dpi, so layout matches print
const MARGIN_MM = 10;

/** Y positions (CSS px from the top of `root`) where a page may break
 * without cutting through a line of text: the bottom of each table row
 * and of each block-level child. */
function breakPoints(root: HTMLElement): number[] {
  const top = root.getBoundingClientRect().top;
  const pts = new Set<number>();
  root.querySelectorAll("tr, .print-area > *, .print-area > * > *").forEach((el) => {
    const r = (el as HTMLElement).getBoundingClientRect();
    if (r.height > 0) pts.add(Math.round(r.bottom - top));
  });
  return [...pts].sort((a, b) => a - b);
}

export async function downloadPdf(root: HTMLElement, filename: string): Promise<void> {
  const [{ toCanvas }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);

  // Lay the area out at A4 width while capturing, so a PDF made on a
  // phone looks like one made on a computer.
  const prev = { width: root.style.width, maxWidth: root.style.maxWidth, background: root.style.background };
  root.style.width = `${CAPTURE_WIDTH}px`;
  root.style.maxWidth = "none";
  root.style.background = "#ffffff";
  try {
    await document.fonts?.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const cssHeight = root.scrollHeight;
    const breaks = breakPoints(root);
    const scale = 2;
    const canvas = await toCanvas(root, {
      pixelRatio: scale,
      width: CAPTURE_WIDTH,
      height: cssHeight,
      backgroundColor: "#ffffff",
      cacheBust: false,
      filter: (n) => !(n instanceof HTMLElement && n.classList.contains("no-print")),
    });

    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const contentW = pageW - MARGIN_MM * 2;
    const mmPerPx = contentW / CAPTURE_WIDTH;
    const pagePx = Math.floor((pageH - MARGIN_MM * 2) / mmPerPx);

    let start = 0;
    let first = true;
    while (start < cssHeight - 2) {
      let end = Math.min(start + pagePx, cssHeight);
      if (end < cssHeight) {
        const fit = breaks.filter((b) => b > start + pagePx * 0.5 && b <= end);
        if (fit.length) end = fit[fit.length - 1];
      }
      const slice = document.createElement("canvas");
      slice.width = canvas.width;
      slice.height = Math.round((end - start) * scale);
      const ctx = slice.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, slice.width, slice.height);
      ctx.drawImage(canvas, 0, Math.round(start * scale), canvas.width, slice.height, 0, 0, slice.width, slice.height);
      if (!first) pdf.addPage();
      pdf.addImage(slice.toDataURL("image/jpeg", 0.92), "JPEG", MARGIN_MM, MARGIN_MM, contentW, (end - start) * mmPerPx);
      first = false;
      start = end;
    }

    const name = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
    const blob = pdf.output("blob");
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  } finally {
    root.style.width = prev.width;
    root.style.maxWidth = prev.maxWidth;
    root.style.background = prev.background;
  }
}
