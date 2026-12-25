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
const LANDSCAPE_WIDTH = 1123;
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

/** Renders `root` (a page's `.print-area`) as an A4 PDF. */
export async function renderPdf(root: HTMLElement): Promise<Blob> {
  const [{ toCanvas, getFontEmbedCSS }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);

  // Lay the area out at A4 width while capturing, so a PDF made on a
  // phone looks like one made on a computer.
  const prev = { width: root.style.width, maxWidth: root.style.maxWidth, background: root.style.background };
  root.style.width = `${CAPTURE_WIDTH}px`;
  root.style.maxWidth = "none";
  root.style.background = "#ffffff";
  root.classList.add("pdf-export"); // larger text, see index.css
  // Same PDF whatever text size this phone is set to.
  const html = document.documentElement;
  const prevFontSize = html.style.fontSize;
  html.style.fontSize = "16px";
  try {
    await document.fonts?.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    // A table that doesn't fit A4 upright goes on its side; one still too
    // wide is scaled down. Either way no column is cut off.
    const wide = root.scrollWidth > CAPTURE_WIDTH + 1;
    let width = CAPTURE_WIDTH;
    if (wide) {
      root.style.width = `${LANDSCAPE_WIDTH}px`;
      width = Math.max(LANDSCAPE_WIDTH, root.scrollWidth);
      root.style.width = `${width}px`;
    }
    const cssHeight = root.scrollHeight;
    const breaks = breakPoints(root);

    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: wide ? "landscape" : "portrait", compress: true });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const contentW = pageW - MARGIN_MM * 2;
    const mmPerPx = contentW / width;
    const pagePx = Math.floor((pageH - MARGIN_MM * 2) / mmPerPx);

    // Where each page starts and ends, breaking between rows.
    const pages: [number, number][] = [];
    for (let start = 0; start < cssHeight - 2;) {
      let end = Math.min(start + pagePx, cssHeight);
      if (end < cssHeight) {
        const fit = breaks.filter((b) => b > start + pagePx * 0.5 && b <= end);
        if (fit.length) end = fit[fit.length - 1];
      }
      pages.push([start, end]);
      start = end;
    }

    // Capture one page at a time. A single image of a long report can
    // exceed what a phone's browser allows for one canvas (iPhone: about
    // 16 million pixels), and the PDF then comes out cut off part-way.
    const fontEmbedCSS = await getFontEmbedCSS(root).catch(() => undefined);
    const scale = 3; // sharp text when zoomed in on a phone; ~8M pixels a page, under the iPhone limit
    for (const [i, [start, end]] of pages.entries()) {
      const h = end - start;
      const canvas = await toCanvas(root, {
        pixelRatio: scale,
        width,
        height: h,
        canvasWidth: width,
        canvasHeight: h,
        backgroundColor: "#ffffff",
        cacheBust: false,
        fontEmbedCSS,
        style: { transform: `translateY(-${start}px)`, transformOrigin: "top left", margin: "0" },
        filter: (n) => !(n instanceof HTMLElement && n.classList.contains("no-print")),
      });
      if (i > 0) pdf.addPage();
      pdf.addImage(canvas.toDataURL("image/jpeg", 0.95), "JPEG", MARGIN_MM, MARGIN_MM, contentW, h * mmPerPx);
      canvas.width = canvas.height = 0; // free the memory before the next page
    }

    return pdf.output("blob");
  } finally {
    root.style.width = prev.width;
    root.style.maxWidth = prev.maxWidth;
    root.style.background = prev.background;
    root.classList.remove("pdf-export");
    html.style.fontSize = prevFontSize;
  }
}

export function pdfName(filename: string): string {
  return filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
}

export async function downloadPdf(root: HTMLElement, filename: string): Promise<void> {
  const blob = await renderPdf(root);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = pdfName(filename);
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
