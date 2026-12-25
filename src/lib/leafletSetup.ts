import L from "leaflet";

// Leaflet's default marker icon references image paths that don't
// survive bundling. Point them at the CDN copy instead — a one-time
// fix applied wherever a Leaflet map is first created.
let fixed = false;
export function ensureLeafletIcons() {
  if (fixed) return;
  fixed = true;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  delete (L.Icon.Default.prototype as any)._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
    iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
    shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  });
}

/** A colored circular marker (used to show tree health at a glance on
 * the farm map) instead of the default pin. */
export function coloredDivIcon(color: string): L.DivIcon {
  return L.divIcon({
    className: "",
    html: `<div style="width:16px;height:16px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.4)"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

/** Satellite photos: trees and rows are visible, where a street map of a
 * farm is blank. Past zoom 18 the pictures are enlarged, as closer ones
 * don't exist for most rural areas. */
export function addSatelliteLayer(map: L.Map) {
  L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
    maxNativeZoom: 18, maxZoom: 21, attribution: "© Esri, Maxar, Earthstar Geographics",
  }).addTo(map);
}

/** A large map pin, easy to drag with a finger; its tip marks the spot. */
export function pinIcon(): L.DivIcon {
  return L.divIcon({
    className: "",
    html: `<svg width="44" height="52" viewBox="0 0 44 52" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.5))"><path d="M22 51C22 51 39 32 39 19A17 17 0 1 0 5 19C5 32 22 51 22 51Z" fill="#E5281E" stroke="#fff" stroke-width="2.5"/><circle cx="22" cy="19" r="6.5" fill="#fff"/></svg>`,
    iconSize: [44, 52],
    iconAnchor: [22, 51],
  });
}
