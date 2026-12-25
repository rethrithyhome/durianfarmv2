export interface GeoPoint { lat: number; lng: number; accuracy: number }

const MIN_MS = 8_000; // keep measuring at least this long: the first fix is usually rough
const MAX_MS = 30_000;
const GOOD_M = 5; // about the best a phone can do under open sky

/** Best estimate from the readings so far: the ones close to the most
 * accurate, averaged with the accurate ones counting more. */
export function combineReadings(readings: GeoPoint[]): GeoPoint {
  const best = Math.min(...readings.map((r) => r.accuracy));
  const use = readings.filter((r) => r.accuracy <= best * 1.5);
  let w = 0, lat = 0, lng = 0;
  for (const r of use) {
    const k = 1 / Math.max(r.accuracy, 1) ** 2;
    w += k; lat += r.lat * k; lng += r.lng * k;
  }
  return { lat: lat / w, lng: lng / w, accuracy: best };
}

/** Measures the position for several seconds rather than taking the first
 * fix, which can be tens of metres off. Calls `onUpdate` as it improves,
 * then `onDone` once (with a Khmer message if nothing was measured).
 * Returns a function that stops early without calling `onDone`. */
export function measureLocation(onUpdate: (p: GeoPoint) => void, onDone: (error?: string) => void): () => void {
  if (!("geolocation" in navigator)) {
    onDone("ទូរស័ព្ទ/browser នេះមិនគាំទ្រ GPS ទេ");
    return () => {};
  }
  const readings: GeoPoint[] = [];
  const started = Date.now();
  let stopped = false;
  const stop = () => { stopped = true; navigator.geolocation.clearWatch(watch); clearInterval(timer); };
  const finish = (error?: string) => { if (stopped) return; stop(); onDone(error); };
  const watch = navigator.geolocation.watchPosition(
    (pos) => {
      if (stopped) return;
      readings.push({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy });
      onUpdate(combineReadings(readings));
    },
    (err) => {
      if (err.code === err.PERMISSION_DENIED) finish("សូមអនុញ្ញាតសិទ្ធិចូលទីតាំង (Location) ក្នុងការកំណត់ទូរស័ព្ទ");
      // Other errors can be momentary; the time limit below decides.
    },
    { enableHighAccuracy: true, timeout: MAX_MS, maximumAge: 0 }
  );
  const timer = setInterval(() => {
    const ms = Date.now() - started;
    const good = readings.length > 0 && combineReadings(readings).accuracy <= GOOD_M;
    if ((ms >= MIN_MS && good) || ms >= MAX_MS) finish(readings.length ? undefined : "ចាប់យកទីតាំងមិនបាន សូមទៅកន្លែងវាលឃើញមេឃ ហើយព្យាយាមម្តងទៀត");
  }, 500);
  return stop;
}

export function googleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}
