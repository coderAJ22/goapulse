"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { drawCoast, removeMap } from "./goa-map";
import { LocateFixed } from "lucide-react";
import "leaflet/dist/leaflet.css";
import type { Destination, Facility, Incident, PressureSnapshot, Zone } from "@/types/database";
import type { Reading } from "@/components/command/data";
import { formatTimestamp } from "@/lib/utils/format";

const offsets: Record<string, [number, number, string]> = {
  "chapora-anjuna": [-14, -15, "Chapora"],
  "north-coast-hub": [-34, 16, "Baga"],
  "panaji-heritage": [20, 0, "Panaji"],
  "south-coast-calm": [0, 0, "South Goa"],
};
type Props = {
  overview: boolean;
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
function marker(snapshot: PressureSnapshot | null | undefined, label?: string, left?: boolean) {
  const node = text(snapshot ? String(snapshot.pressure_score) : "–");
  node.className = "ops-score";
  node.dataset.level = snapshot?.pressure_level || "";
  if (label) {
    const tag = text(label);
    tag.className = left ? "ops-left" : "ops-right";
    node.appendChild(tag);
  }
  return L.divIcon({ html: node, iconSize: [36, 36], className: "ops-pin" });
}
export function MapView({
  overview,
  destination,
  zones,
  readings,
  incidents,
  facilities,
  onZone,
  onIncident,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const regional = overview && destination.slug === "goa";
  const reset = useRef<() => void>(() => {});
  const [tilesUnavailable, setTilesUnavailable] = useState(false);
  const mapRef = useRef<L.Map | null>(null);
  const callbacks = useRef({ onZone, onIncident });
  useEffect(() => {
    callbacks.current = { onZone, onIncident };
  }, [onZone, onIncident]);

  useEffect(() => {
    const map = L.map(ref.current!, {
      scrollWheelZoom: false,
      zoomControl: false,
      zoomSnap: 0.0625,
      zoomDelta: 0.65,
      maxBoundsViscosity: 1,
    });
    mapRef.current = map;
    map.attributionControl.setPrefix(false);
    L.control.zoom({ position: "topright" }).addTo(map);
    let teardown: (() => void) | undefined;
    if (regional) {
      teardown = drawCoast(map);
    } else {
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
    }
    let previousSize = "";
    const resize = new ResizeObserver(() => {
      const frame = ref.current;
      if (!frame?.clientWidth) return;
      const size = frame.clientWidth + "x" + frame.clientHeight;
      map.invalidateSize();
      if (previousSize !== size && regional) reset.current();
      previousSize = size;
    });
    resize.observe(ref.current!);
    return () => {
      resize.disconnect();
      teardown?.();
      removeMap(map);
      mapRef.current = null;
    };
  }, [regional]);

  useEffect(() => {
    const map = mapRef.current!;
    const layer = L.layerGroup().addTo(map);
    const points: L.LatLngTuple[] = [];
    const center: L.LatLngTuple = [destination.center_lat, destination.center_lng];
    const labels: {
      anchor: L.LatLngTuple;
      badge: L.Marker;
      line: L.Polyline;
      offset?: [number, number, string];
    }[] = [];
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
      // Show the source score at its zone centre without inventing readings between zones.
      if (overview && s) {
        const field = document.createElement("span");
        field.dataset.level = s.pressure_level;
        field.className = "ops-heat-point";
        L.marker(coords, {
          icon: L.divIcon({ html: field, iconSize: [1, 1], className: "ops-heat-anchor" }),
          interactive: false,
          keyboard: false,
          pane: "overlayPane",
        }).addTo(layer);
      }
      const offset = regional ? offsets[z.slug] : undefined;
      const badge = L.marker(coords, {
        icon: marker(s, offset?.[2], (offset?.[0] ?? 0) <= 0),
        title: z.name,
        alt: z.name + " · " + summary,
      })
        .bindTooltip(text(z.name + " · " + summary))
        .on("click", () => callbacks.current.onZone(z.id))
        .addTo(layer);
      badge.getElement()?.setAttribute("aria-label", z.name + " · " + summary);
      const line = L.polyline([], { weight: 1.6, color: "#567395", interactive: false }).addTo(
        layer,
      );
      if (offset && (offset[0] || offset[1]))
        L.circleMarker(coords, {
          radius: 3,
          weight: 1,
          color: "white",
          fillColor: "#36547d",
          fillOpacity: 1,
          interactive: false,
        }).addTo(layer);
      labels.push({ anchor: coords, badge, line, offset });
    }
    if (!regional && zones.length !== 1) {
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
    reset.current = () => {
      map.fitBounds(points.length ? points : [center], {
        paddingTopLeft: regional ? [30, 62] : [36, 36],
        paddingBottomRight: regional ? [30, 48] : [36, 36],
        maxZoom: zones.length === 1 ? 15 : destination.default_zoom + 1,
        animate: false,
      });
    };
    reset.current();
    // Keep the coordinate fixed and use a leader line for a score that would cover another label.
    function positionLabels() {
      const occupied: L.Point[] = [];
      for (const { anchor, badge, line, offset } of labels) {
        const point = map.latLngToLayerPoint(anchor);
        let target = offset ? point.add([offset[0], offset[1]]) : point;
        if (offset && offset[0] < 0) {
          const min = map.containerPointToLayerPoint([offset[2] === "Baga" ? 69 : 83, 0]);
          if (map.getZoom() < 10.1 && point.x > min.x && target.x < min.x) target.x = min.x;
        }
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
  }, [destination, zones, readings, incidents, facilities, regional, overview]);
  return (
    <div className="relative h-full">
      <div
        ref={ref}
        role="region"
        aria-label="Interactive destination map"
        className="isolate z-0 h-full min-h-72 w-full bg-slate-100"
      />
      <button
        className="ops-center"
        type="button"
        title="Recenter map"
        aria-label="Recenter map"
        onClick={() => reset.current()}
      >
        <LocateFixed size={18} />
      </button>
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
