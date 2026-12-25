import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Check, LocateFixed, MapPin, RotateCcw, TriangleAlert } from "lucide-react";
import type { Tree } from "@/types/domain";
import { measureLocation } from "@/lib/geo";
import { healthInfo } from "@/lib/constants";
import { addSatelliteLayer, coloredDivIcon, pinIcon } from "@/lib/leafletSetup";
import { C, tint } from "@/lib/tokens";

interface Point { lat: number; lng: number }

function quality(m: number) {
  if (m <= 6) return { label: "ល្អ", color: C.paid, hint: "អាចរក្សាទុកបាន" };
  if (m <= 12) return { label: "មធ្យម", color: C.goldDeep, hint: "អាចច្រឡំជាមួយដើមជិតៗ — ចាប់ម្តងទៀត ឬអូសម្ជុលឲ្យត្រូវដើម" };
  return { label: "ខ្សោយ", color: C.owed, hint: "ខុសឆ្ងាយពេក — ទៅកន្លែងឃើញមេឃ ហើយចាប់ម្តងទៀត" };
}

/** Tree position: measured over several seconds with its accuracy shown,
 * then checked (and corrected by dragging) on a satellite map. */
export function GpsPicker({ lat, lng, trees, onChange }: { lat: number | null; lng: number | null; trees: Tree[]; onChange: (p: Point | null) => void }) {
  const [measuring, setMeasuring] = useState(false);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [moved, setMoved] = useState(false);
  const [error, setError] = useState("");
  const stopRef = useRef<(() => void) | null>(null);
  useEffect(() => () => stopRef.current?.(), []);

  const stop = () => { stopRef.current?.(); stopRef.current = null; setMeasuring(false); };
  const start = () => {
    stop();
    setError(""); setMoved(false); setAccuracy(null); setMeasuring(true);
    stopRef.current = measureLocation(
      (p) => { setAccuracy(p.accuracy); onChange({ lat: p.lat, lng: p.lng }); },
      (err) => { stopRef.current = null; setMeasuring(false); if (err) setError(err); },
    );
  };

  const has = lat != null && lng != null;
  const q = accuracy != null ? quality(accuracy) : null;
  const btn = "flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold";

  return (
    <div className="mb-4">
      <div className="text-[0.78125rem] font-medium mb-1.5" style={{ color: C.inkSoft }}>ទីតាំង GPS (ស្រេចចិត្ត)</div>

      {measuring && (
        <div className="rounded-xl p-3 mb-2" style={{ background: C.bgAlt }}>
          <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: C.ink }}>
            <LocateFixed size={16} className="animate-pulse shrink-0" />
            {accuracy == null ? "កំពុងរកទីតាំង..." : <>កំពុងវាស់ឲ្យកាន់តែត្រូវ... <span className="whitespace-nowrap" style={{ color: q?.color }}>±{Math.round(accuracy)} ម៉ែត្រ</span></>}
          </div>
          <div className="text-[0.6875rem] mt-1" style={{ color: C.inkSoft }}>សូមឈរនៅជិតគល់ដើម កុំដើរ (៨–៣០ វិនាទី)</div>
        </div>
      )}

      {!measuring && has && (
        <div className="flex items-start gap-2 rounded-xl p-3 mb-2" style={{ background: tint(moved || !q ? C.greenMid : q.color, 10) }}>
          {q && !moved && accuracy! > 12 ? <TriangleAlert size={16} className="shrink-0 mt-0.5" color={q.color} /> : <Check size={16} className="shrink-0 mt-0.5" color={moved || !q ? C.greenMid : q.color} />}
          <div className="min-w-0">
            <div className="text-xs font-semibold" style={{ color: moved || !q ? C.ink : q.color }}>
              {moved ? "បានកែទីតាំងដោយដៃ" : q ? `ភាពត្រឹមត្រូវ៖ ${q.label} (±${Math.round(accuracy!)} ម៉ែត្រ)` : "មានទីតាំងរួចហើយ"}
            </div>
            {q && !moved && <div className="text-[0.6875rem]" style={{ color: C.ink }}>{q.hint}</div>}
            <div className="text-[0.6875rem] mt-0.5" style={{ color: C.inkSoft }}>{lat.toFixed(6)}, {lng.toFixed(6)}</div>
          </div>
        </div>
      )}

      {has && (
        <>
          <PositionMap lat={lat} lng={lng} accuracy={moved ? null : accuracy} trees={trees} onMove={(p) => { stop(); setMoved(true); onChange(p); }} />
          <div className="text-[0.6875rem] mt-1.5 mb-2" style={{ color: C.inkSoft }}>បើម្ជុលមិនចំដើម សូមអូសម្ជុលទៅដាក់លើដើម។ ចំណុចពណ៌ = ដើមដែលបានកត់រួច (ចុចមើលលេខកូដ)។</div>
        </>
      )}

      <div className="flex gap-2">
        {measuring ? (
          <button type="button" onClick={stop} className={btn} style={{ background: C.bgAlt, color: C.green }}>{has ? "យកទីតាំងនេះ" : "បោះបង់"}</button>
        ) : has ? (
          <>
            <button type="button" onClick={start} className={btn} style={{ background: C.bgAlt, color: C.green }}><RotateCcw size={14} /> ចាប់ម្តងទៀត</button>
            <button type="button" onClick={() => { setAccuracy(null); setMoved(false); onChange(null); }} className="rounded-xl px-4 text-xs font-semibold" style={{ background: C.bgAlt, color: C.red }}>លុប</button>
          </>
        ) : (
          <button type="button" onClick={start} className={btn} style={{ background: C.bgAlt, color: C.green }}><MapPin size={15} /> ចាប់យកទីតាំង GPS (ត្រូវឈរនៅជិតដើម)</button>
        )}
      </div>
      {error && <div className="text-[0.6875rem] mt-1" style={{ color: C.red }}>{error}</div>}
    </div>
  );
}

function PositionMap({ lat, lng, accuracy, trees, onMove }: { lat: number; lng: number; accuracy: number | null; trees: Tree[]; onMove: (p: Point) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const layers = useRef<{ map: L.Map; pin: L.Marker; circle: L.Circle } | null>(null);
  const onMoveRef = useRef(onMove);
  useEffect(() => { onMoveRef.current = onMove; });

  useEffect(() => {
    if (!ref.current) return;
    const map = L.map(ref.current, { maxZoom: 21 }).setView([lat, lng], 20);
    map.attributionControl.setPrefix(false);
    addSatelliteLayer(map);
    for (const t of trees) {
      if (t.lat == null || t.lng == null) continue;
      const name = document.createElement("span"); // as text: a code is typed by users
      name.textContent = t.code;
      L.marker([t.lat, t.lng], { icon: coloredDivIcon(healthInfo(t.health).color) }).addTo(map).bindPopup(name, { closeButton: false });
    }
    const circle = L.circle([lat, lng], { radius: 0, color: "#fff", weight: 1.5, fillColor: "#3B9CFF", fillOpacity: 0.25, interactive: false }).addTo(map);
    const pin = L.marker([lat, lng], { icon: pinIcon(), draggable: true, zIndexOffset: 1000 }).addTo(map);
    pin.on("dragend", () => { const p = pin.getLatLng(); onMoveRef.current({ lat: p.lat, lng: p.lng }); });
    layers.current = { map, pin, circle };
    return () => { map.remove(); layers.current = null; };
    // Built once; the next effect keeps the pin and circle up to date.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const l = layers.current;
    if (!l) return;
    l.pin.setLatLng([lat, lng]);
    l.circle.setLatLng([lat, lng]).setRadius(accuracy ?? 0);
    if (accuracy != null) l.map.fitBounds(l.circle.getBounds(), { maxZoom: 20, animate: false });
  }, [lat, lng, accuracy]);

  return <div ref={ref} className="w-full h-56 rounded-xl overflow-hidden" style={{ background: C.bgAlt, isolation: "isolate" }} />;
}
