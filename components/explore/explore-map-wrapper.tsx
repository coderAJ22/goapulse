"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Layers } from "lucide-react";
import type { Facility, PressureSnapshot, Zone } from "@/types/database";
import { cn } from "@/lib/utils/cn";
import type { EnrichedPlace } from "./lib/explore-api";
import type { ExploreMapLayers } from "./explore-map";

const DynamicExploreMap = dynamic(
  () => import("./explore-map").then((mod) => mod.ExploreMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[460px] w-full items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-sm text-[var(--muted-foreground)]">
        Loading interactive map…
      </div>
    ),
  }
);

interface ExploreMapWrapperProps {
  center: [number, number];
  zoom: number;
  zones: Zone[];
  places: EnrichedPlace[];
  facilities: Facility[];
  pressureSnapshots: PressureSnapshot[];
  showLayerControls?: boolean;
  showLegend?: boolean;
  selectedPlaceId?: string | null;
  onSelectPlace?: (placeId: string) => void;
  heightClassName?: string;
  initialLayers?: Partial<ExploreMapLayers>;
}

const LAYER_META: Array<{ key: keyof ExploreMapLayers; label: string }> = [
  { key: "places", label: "Places" },
  { key: "alternatives", label: "Calmer picks" },
  { key: "zones", label: "Pressure zones" },
  { key: "parking", label: "Parking" },
  { key: "facilities", label: "Facilities" },
];

export function ExploreMapWrapper({
  center,
  zoom,
  zones,
  places,
  facilities,
  pressureSnapshots,
  showLayerControls = true,
  showLegend = true,
  selectedPlaceId,
  onSelectPlace,
  heightClassName = "h-[460px]",
  initialLayers,
}: ExploreMapWrapperProps) {
  const [layers, setLayers] = useState<ExploreMapLayers>({
    zones: true,
    places: true,
    facilities: false,
    parking: true,
    alternatives: true,
    ...initialLayers,
  });

  function toggleLayer(key: keyof ExploreMapLayers) {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <div className="space-y-3">
      {showLayerControls ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted-foreground)]">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Layers:
          </span>
          {LAYER_META.map((item) => {
            const active = layers[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleLayer(item.key)}
                aria-pressed={active}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  active
                    ? "border-[var(--primary)] bg-[#eaf3ff] text-[#034bb8]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="relative z-0">
        <DynamicExploreMap
          center={center}
          zoom={zoom}
          zones={zones}
          places={places}
          facilities={facilities}
          pressureSnapshots={pressureSnapshots}
          layers={layers}
          selectedPlaceId={selectedPlaceId}
          onSelectPlace={onSelectPlace}
          heightClassName={heightClassName}
        />
      </div>

      {showLegend ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--muted-foreground)]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#16a34a]" /> Low (0–29)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#2563eb]" /> Moderate (30–49)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#d97706]" /> Elevated (50–69)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ea580c]" /> High (70–84)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#055bd8]" /> ★ Calmer pick
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#1e40af] text-[9px] font-bold text-white">
                P
              </span>{" "}
              Parking
            </span>
          </div>
          <span>Map data &copy; OpenStreetMap contributors</span>
        </div>
      ) : null}
    </div>
  );
}
