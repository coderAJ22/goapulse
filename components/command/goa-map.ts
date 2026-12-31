/// <reference types="next/image-types/global" />
import L from "leaflet";
import coast from "./goa.webp";

// Web Mercator tiles z11, x [1440,1448), y [933,940). Rendered from OpenFreeMap
// vector data. Keep attribution visible even when the overview runs offline.
const extent = L.latLngBounds([14.6048471551, 73.125], [15.7922535704, 74.53125]);
const towns = [
  [15.403, 73.813, "Vasco da Gama"],
  [15.399, 74.011, "Ponda"],
  [15.273, 73.958, "Margao"],
  [15.531, 74.134, "Valpoi"],
  [15.234, 74.153, "Sanguem"],
  [15.594, 73.948, "Bicholim"],
  [15.355, 73.633, "Arabian Sea"],
] as const;

/**
 * Use instead of map.remove(). Leaflet finishes a zoom animation on a 250 ms
 * timer that remove() does not cancel, so leaving the page mid-zoom threw
 * "Cannot read properties of undefined (reading '_leaflet_pos')".
 */
export function removeMap(map: L.Map) {
  map.stop();
  (map as L.Map & { _animatingZoom?: boolean })._animatingZoom = false;
  map.remove();
}

export function drawCoast(map: L.Map) {
  const layer = L.imageOverlay(coast.src, extent, {
    pane: "tilePane",
    zIndex: 1,
    attribution:
      '<a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a> · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  map.setMaxBounds(extent);
  map.setMaxZoom(11.75);
  function constrain() {
    // getBoundsZoom clamps to the existing minimum, so it cannot shrink
    // after a wide display rotates or a split view gets narrower.
    const { x, y } = map.getSize();
    const scale = Math.max(x / (8 * 256), y / (7 * 256));
    if (scale > 0) map.setMinZoom(Math.ceil((11 + Math.log2(scale)) * 16) / 16);
  }
  constrain();
  map.on("resize", constrain);
  const labels = L.layerGroup().addTo(map);
  const tags: L.Marker[] = [];
  for (const [lat, lng, name] of towns) {
    const tag = document.createElement("span");
    tag.textContent = name;
    const icon = L.divIcon({
      html: tag,
      className: name === "Arabian Sea" ? "ops-sea" : "ops-town",
      iconSize: [120, 18],
    });
    tags.push(
      L.marker([lat, lng], { icon, interactive: false, keyboard: false, zIndexOffset: -500 }).addTo(
        labels,
      ),
    );
  }
  function avoidControls() {
    const size = map.getSize();
    for (const tag of tags) {
      const { x, y } = map.latLngToContainerPoint(tag.getLatLng());
      const label = tag.getElement()?.firstElementChild;
      if (!(label instanceof HTMLElement)) continue;
      const margin = label.offsetWidth / 2 + 4;
      const hidden =
        x < margin ||
        x > size.x - margin ||
        y < 10 ||
        y > size.y - 24 ||
        (y < 158 && x + margin > size.x - 56);
      label.style.visibility = hidden ? "hidden" : "visible";
    }
  }
  map.on("moveend resize", avoidControls);
  return () => {
    map.off("moveend resize", avoidControls);
    map.off("resize", constrain);
    labels.remove();
    layer.remove();
  };
}
