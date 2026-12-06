import { useEffect, useState } from "react";
import { qrDataUrl } from "@/lib/qr";
import { C } from "@/lib/tokens";

/** A QR code generated on the device — works offline and in print. */
export function QrImage({ value, size = 220, alt, className, onReady }: { value: string; size?: number; alt?: string; className?: string; onReady?: (dataUrl: string) => void }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    qrDataUrl(value, size).then((u) => { if (alive) { setSrc(u); onReady?.(u); } }).catch(() => { if (alive) setSrc(null); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, size]);
  if (!src) return <div className={className} style={{ aspectRatio: "1", background: C.bgAlt, borderRadius: 8 }} />;
  return <img src={src} alt={alt ?? value} width={size} height={size} className={className} />;
}
