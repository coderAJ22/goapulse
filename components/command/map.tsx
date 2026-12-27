"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Destination, Facility, Incident, PressureSnapshot, Zone } from "@/types/database";
import type { Reading } from "@/components/command/data";
import { formatTimestamp } from "@/lib/utils/format";

const colors = {
  low: "#15803d",
  moderate: "#2563eb",
  elevated: "#b77905",
  high: "#c2410c",
  critical: "#bc2626",
};
type Props = {
  destination: Destination;
  zones: Zone[];
  readings: Reading[];
  incidents: Incident[];
  facilities: Facility[];
  onZone: (id: string) => void;
  onIncident: (id: string) => void;
};

// Text from reports and facility records must never be interpreted as Leaflet popup HTML.
function text(value: string) {
  const node = document.createElement("span");
  node.textContent = value;
  return node;
}
function marker(snapshot: PressureSnapshot | null | undefined) {
  const color = snapshot ? colors[snapshot.pressure_level] : "#475569";
  const node = text(snapshot ? String(snapshot.pressure_score) : "–");
  node.style.cssText =
    "display:grid;place-items:center;width:34px;height:34px;border-radius:50%;color:white;border:2px solid white;font:bold 14px system-ui;background:" +
    color +
    ";box-shadow:0 0 0 6px " +
    color +
    "40,0 2px 5px #0f172a50";
  return L.divIcon({ html: node, iconSize: [34, 34], className: "" });
}

export function MapView({
  destination,
  zones,
  readings,
  incidents,
  facilities,
  onZone,
  onIncident,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [tilesUnavailable, setTilesUnavailable] = useState(false);
  const mapRef = useRef<L.Map | null>(null);
  const callbacks = useRef({ onZone, onIncident });
  useEffect(() => {
    callbacks.current = { onZone, onIncident };
  }, [onZone, onIncident]);

  useEffect(() => {
    const map = L.map(ref.current!, { scrollWheelZoom: false, zoomControl: false, zoomSnap: 0.25 });
    mapRef.current = map;
    L.control.zoom({ position: "topright" }).addTo(map);
    const tiles = L.tileLayer(
      process.env.NEXT_PUBLIC_OSM_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      },
    ).addTo(map);
    tiles.on("load", () => {
      const images = tiles.getContainer()?.querySelectorAll("img.leaflet-tile");
      setTilesUnavailable(
        !!images?.length &&
          !Array.from(images).some((img) => (img as HTMLImageElement).naturalWidth > 0),
      );
    });
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(ref.current!);
    return () => {
      resize.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current!;
    const layer = L.layerGroup().addTo(map);
    const points: L.LatLngTuple[] = [];
    const center: L.LatLngTuple = [destination.center_lat, destination.center_lng];
    const labels: { anchor: L.LatLngTuple; badge: L.Marker; line: L.Polyline }[] = [];
    for (const z of zones) {
      const coords: L.LatLngTuple = [z.center_lat, z.center_lng];
      points.push(coords);
      const s = readings.find((r) => r.zone_id === z.id)?.snapshot;
      const summary = s
        ? [
            s.pressure_level,
            s.pressure_score + "/100",
            s.source,
            s.is_demo ? "demo" : "",
            s.confidence + " confidence",
            formatTimestamp(s.recorded_at),
          ]
            .filter(Boolean)
            .join(" · ")
        : "No reading";
      const badge = L.marker(coords, { icon: marker(s), title: z.name })
        .bindTooltip(text(z.name + " · " + summary))
        .on("click", () => callbacks.current.onZone(z.id))
        .addTo(layer);
      const line = L.polyline([], { weight: 2, color: "#334155", interactive: false }).addTo(layer);
      labels.push({ anchor: coords, badge, line });
    }
    if (zones.length !== 1) {
      points.push(center);
      L.circleMarker(center, {
        color: "white",
        weight: 2,
        fillColor: "#0f766e",
        radius: 7,
        fillOpacity: 1,
      })
        .bindTooltip(text(destination.name), { permanent: true, direction: "right" })
        .bindPopup(text(destination.description || destination.name))
        .addTo(layer);
    }
    for (const f of facilities) {
      const coords: L.LatLngTuple = [f.lat, f.lng];
      points.push(coords);
      L.circleMarker(coords, {
        color: "#fff",
        weight: 2,
        fillColor: "#334155",
        fillOpacity: 1,
        radius: 6,
      })
        .bindTooltip(text(f.name))
        .bindPopup(text(f.name + " · " + f.status + " · " + (f.capacity_notes || f.facility_type)))
        .addTo(layer);
    }
    for (const i of incidents) {
      if (i.lat == null || i.lng == null) continue;
      const coords: L.LatLngTuple = [i.lat, i.lng];
      points.push(coords);
      L.circleMarker(coords, {
        color: "#fff",
        weight: 2,
        fillColor: "#be123c",
        radius: 7,
        fillOpacity: 1,
      })
        .bindTooltip(
          text(
            [i.title, i.severity, i.source, i.is_demo ? "demo" : "", formatTimestamp(i.created_at)]
              .filter(Boolean)
              .join(" · "),
          ),
        )
        .on("click", () => callbacks.current.onIncident(i.id))
        .addTo(layer);
    }
    map.fitBounds(points, {
      padding: [36, 36],
      maxZoom: zones.length === 1 ? 15 : destination.default_zoom + 1,
      animate: false,
    });
    // Keep the coordinate fixed and use a leader line for a score that would cover another label.
    function positionLabels() {
      const occupied: L.Point[] = [];
      for (const { anchor, badge, line } of labels) {
        const point = map.latLngToLayerPoint(anchor);
        let target = point;
        for (let step = 1; occupied.some((p) => p.distanceTo(target) < 45); step++) {
          target = point.add([Math.ceil(step / 2) * 48 * (step % 2 ? 1 : -1), 0]);
        }
        const end = map.layerPointToLatLng(target);
        badge.setLatLng(end);
        line.setLatLngs(target === point ? [] : [anchor, end]);
        occupied.push(target);
      }
    }
    positionLabels();
    map.on("zoomend", positionLabels);
    return () => {
      map.off("zoomend", positionLabels);
      layer.remove();
    };
  }, [destination, zones, readings, incidents, facilities]);
  return (
    <div className="relative h-full">
      <div
        ref={ref}
        role="region"
        aria-label="Interactive destination map"
        className="isolate z-0 h-full min-h-72 w-full bg-slate-100"
      />
      {tilesUnavailable && (
        <p
          role="status"
          className="absolute left-2 top-2 max-w-[70%] rounded bg-white p-2 text-xs shadow"
        >
          Base map unavailable. Location markers are still active.
        </p>
      )}
    </div>
  );
}
