"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { drawCoast, removeMap } from "@/components/command/goa-map";
import "leaflet/dist/leaflet.css";
import type { Facility, PressureLevel, PressureSnapshot, Zone } from "@/types/database";
import { FACILITY_TYPE_LABEL, PLACE_CATEGORY_LABEL } from "./lib/category-map";
import type { EnrichedPlace } from "./lib/explore-api";

export interface ExploreMapLayers {
  zones: boolean;
  places: boolean;
  facilities: boolean;
  parking: boolean;
  alternatives: boolean;
}

interface ExploreMapProps {
  center: [number, number];
  zoom: number;
  zones: Zone[];
  places: EnrichedPlace[];
  facilities: Facility[];
  pressureSnapshots: PressureSnapshot[];
  layers: ExploreMapLayers;
  selectedPlaceId?: string | null;
  onSelectPlace?: (placeId: string) => void;
  heightClassName?: string;
}

const PRESSURE_HEX: Record<PressureLevel, string> = {
  low: "#16a34a",
  moderate: "#2563eb",
  elevated: "#d97706",
  high: "#ea580c",
  critical: "#dc2626",
};

// Leaflet accepts HTML strings, including text supplied by the destination database.
function popupText(value: unknown) {
  const span = document.createElement("span");
  span.textContent = String(value);
  return span.innerHTML;
}

function makeDotIcon(color: string, size: number, ring = "#ffffff", label = "") {
  return L.divIcon({
    className: "placepulse-map-marker",
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2.5px solid ${ring};box-shadow:0 2px 6px rgba(15,23,42,0.28);display:flex;align-items:center;justify-content:center;color:#fff;font-size:10px;font-weight:700;line-height:1;">${label}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

export function ExploreMap({
  center,
  zoom,
  zones,
  places,
  facilities,
  pressureSnapshots,
  layers,
  selectedPlaceId,
  onSelectPlace,
  heightClassName = "h-[460px]",
}: ExploreMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const tileUrl =
      process.env.NEXT_PUBLIC_OSM_TILE_URL || "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: false,
      zoomSnap: 0.0625,
      zoomControl: true,
    });

    const clearCoast = drawCoast(map);
    map.setMaxZoom(18);
    if (!selectedPlaceId) {
      map.fitBounds(
        [
          [15.045, 73.71],
          [15.615, 74.02],
        ],
        { padding: [32, 40] },
      );
    }
    // Keep the local overview beneath street tiles when the provider is unavailable.
    const tiles = L.tileLayer(tileUrl, {
      zIndex: 3,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 18,
    });
    function adjustTiles() {
      if (map.getZoom() > 11.25) {
        if (!map.hasLayer(tiles)) tiles.addTo(map);
      } else tiles.remove();
    }
    adjustTiles();
    map.on("zoomend", adjustTiles);

    mapRef.current = map;
    layerGroupRef.current = L.layerGroup().addTo(map);

    return () => {
      map.off("zoomend", adjustTiles);
      clearCoast();
      removeMap(map);
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, [center, zoom, selectedPlaceId]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const pressureByZone = new Map<string, PressureSnapshot>();
    for (const snap of pressureSnapshots) {
      if (!snap.place_id && !pressureByZone.has(snap.zone_id)) {
        pressureByZone.set(snap.zone_id, snap);
      }
    }

    if (layers.zones) {
      for (const zone of zones) {
        const snap = pressureByZone.get(zone.id);
        const color = snap ? PRESSURE_HEX[snap.pressure_level] : "#64748b";
        const circle = L.circle([zone.center_lat, zone.center_lng], {
          radius: 4200,
          color,
          weight: 1.5,
          opacity: 0.75,
          fillColor: color,
          fillOpacity: 0.14,
        });
        circle.bindPopup(
          `<div style="font-family:Inter,sans-serif;min-width:190px;">
            <div style="font-size:11px;color:#526484;text-transform:uppercase;letter-spacing:0.04em;">Zone</div>
            <div style="font-size:14px;font-weight:600;color:#07183f;margin-top:2px;">${popupText(zone.name)}</div>
            ${
              snap
                ? `<div style="margin-top:6px;font-size:12px;color:#07183f;">Pressure: <strong>${popupText(snap.pressure_score)}/100 (${popupText(snap.pressure_level)})</strong></div>
                   <div style="margin-top:2px;font-size:11px;color:#92400e;">Source: ${popupText(snap.source)} · ${popupText(snap.confidence)} confidence</div>`
                : `<div style="margin-top:6px;font-size:12px;color:#526484;">No pressure snapshot yet</div>`
            }
          </div>`,
        );
        circle.addTo(group);
      }
    }

    if (layers.places || layers.alternatives) {
      for (const place of places) {
        const isAlt = place.is_alternative_candidate;
        if (isAlt ? !layers.alternatives : !layers.places) continue;

        const isSelected = selectedPlaceId === place.id;
        const level = place.pressure?.pressure_level;
        const color = isAlt ? "#055bd8" : level ? PRESSURE_HEX[level] : "#334155";
        const size = isSelected ? 24 : isAlt ? 20 : 18;
        const label = isAlt ? "★" : "";

        const marker = L.marker([place.lat, place.lng], {
          icon: makeDotIcon(color, size, isSelected ? "#07183f" : "#ffffff", label),
          title: place.name,
        });

        marker.bindPopup(
          `<div style="font-family:Inter,sans-serif;min-width:210px;">
            <div style="font-size:11px;color:#526484;">${PLACE_CATEGORY_LABEL[place.category]}${isAlt ? " · Calmer alternative" : ""}</div>
            <div style="font-size:14px;font-weight:600;color:#07183f;margin-top:2px;">${popupText(place.name)}</div>
            ${
              place.pressure
                ? `<div style="margin-top:6px;font-size:12px;color:#07183f;">Est. pressure: <strong>${popupText(place.pressure.pressure_score)}/100 (${popupText(place.pressure.pressure_level)})</strong></div>`
                : ""
            }
            ${
              place.best_visit_window
                ? `<div style="margin-top:3px;font-size:11px;color:#526484;">Best window: ${popupText(place.best_visit_window)}</div>`
                : ""
            }
            <div style="margin-top:8px;display:flex;gap:10px;align-items:center;">
              <a href="/explore/places/${encodeURIComponent(place.slug)}" style="font-size:12px;font-weight:600;color:#055bd8;text-decoration:none;">View details &rarr;</a>
              ${
                place.pressure?.is_demo
                  ? `<span style="font-size:10px;color:#92400e;">Demo data</span>`
                  : ""
              }
            </div>
          </div>`,
        );

        if (onSelectPlace) {
          marker.on("click", () => onSelectPlace(place.id));
        }

        marker.addTo(group);
      }
    }

    if (layers.facilities || layers.parking) {
      for (const fac of facilities) {
        const isParking = fac.facility_type === "parking";
        if (isParking && !layers.parking) continue;
        if (!isParking && !layers.facilities) continue;

        const color =
          fac.status === "operational" ? (isParking ? "#1e40af" : "#526484") : "#d97706";

        const marker = L.marker([fac.lat, fac.lng], {
          icon: makeDotIcon(color, isParking ? 16 : 12, "#ffffff", isParking ? "P" : ""),
          title: fac.name,
        });

        marker.bindPopup(
          `<div style="font-family:Inter,sans-serif;min-width:180px;">
            <div style="font-size:11px;color:#526484;">${FACILITY_TYPE_LABEL[fac.facility_type]}</div>
            <div style="font-size:13px;font-weight:600;color:#07183f;margin-top:2px;">${popupText(fac.name)}</div>
            <div style="margin-top:4px;font-size:11px;color:${fac.status === "operational" ? "#166534" : "#92400e"};">Status: ${popupText(fac.status)}</div>
            ${fac.capacity_notes ? `<div style="margin-top:3px;font-size:11px;color:#526484;">${popupText(fac.capacity_notes)}</div>` : ""}
          </div>`,
        );
        marker.addTo(group);
      }
    }
  }, [zones, places, facilities, pressureSnapshots, layers, selectedPlaceId, onSelectPlace]);

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] ${heightClassName}`}
      aria-label="Interactive OpenStreetMap explorer showing Goa destinations, zones, and facilities"
    />
  );
}
