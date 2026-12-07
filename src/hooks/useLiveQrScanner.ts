import { useEffect, useRef, useState } from "react";
import { loadJsQR } from "@/lib/qr";

interface Options {
  active: boolean;
  /** Return true to stop scanning; false to keep scanning (e.g. the code
   * wasn't one of ours). */
  onDecoded: (text: string) => boolean;
}

function cameraErrorMessage(err: unknown): string {
  const name = err instanceof Error ? err.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "មិនបានអនុញ្ញាតឲ្យប្រើកាមេរ៉ា — សូមបើកសិទ្ធិកាមេរ៉ាសម្រាប់គេហទំព័រនេះ ក្នុងការកំណត់ (Settings) របស់ទូរស័ព្ទ ឬប្រើប៊ូតុង «ថតរូប» ខាងក្រោម";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "រកមិនឃើញកាមេរ៉ាលើឧបករណ៍នេះទេ";
  if (name === "NotReadableError") return "កាមេរ៉ាកំពុងប្រើដោយកម្មវិធីផ្សេង — សូមបិទកម្មវិធីនោះ រួចសាកម្តងទៀត";
  return "មិនអាចបើកកាមេរ៉ាបានទេ — សូមប្រើប៊ូតុង «ថតរូប» ខាងក្រោម";
}

/** Opens the device camera and continuously scans the live feed for a QR
 * code. Far faster and more forgiving than "take a photo, then decode" —
 * the person just holds the camera up and adjusts in real time. */
export function useLiveQrScanner({ active, onDecoded }: Options) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const cb = useRef(onDecoded);
  useEffect(() => { cb.current = onDecoded; }, [onDecoded]);

  useEffect(() => {
    if (!active) return;
    let stream: MediaStream | null = null;
    let timer = 0;
    let stopped = false;
    let lastText = "";
    let lastAt = 0;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("ឧបករណ៍/កម្មវិធីរុករកនេះមិនគាំទ្រកាមេរ៉ាផ្ទាល់ទេ — សូមប្រើប៊ូតុង «ថតរូប» ខាងក្រោម");
        return;
      }
      try {
        const [jsQR, s] = await Promise.all([
          loadJsQR(),
          navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }),
        ]);
        stream = s;
        if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
        const video = videoRef.current;
        if (!video) return;
        video.setAttribute("playsinline", "true");
        video.muted = true;
        video.srcObject = stream;
        await video.play();
        setReady(true);

        const tick = () => {
          if (stopped) return;
          if (video.readyState >= video.HAVE_CURRENT_DATA && video.videoWidth && ctx) {
            // Scan the centre square at a moderate resolution — quick on
            // older phones, and that's where people aim the code anyway.
            const side = Math.min(video.videoWidth, video.videoHeight);
            const sx = (video.videoWidth - side) / 2, sy = (video.videoHeight - side) / 2;
            const w = 520;
            canvas.width = w; canvas.height = w;
            ctx.drawImage(video, sx, sy, side, side, 0, 0, w, w);
            const img = ctx.getImageData(0, 0, w, w);
            const result = jsQR(img.data, w, w);
            if (result?.data) {
              const now = Date.now();
              // Don't re-report the same rejected code every frame.
              if (result.data !== lastText || now - lastAt > 2500) {
                lastText = result.data; lastAt = now;
                if (cb.current(result.data)) return;
              }
            }
          }
          timer = window.setTimeout(tick, 120);
        };
        tick();
      } catch (err) {
        if (!stopped) setError(cameraErrorMessage(err));
      }
    }
    start();

    return () => {
      stopped = true;
      setReady(false);
      setError("");
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [active]);

  return { videoRef, error, ready: active && ready };
}
