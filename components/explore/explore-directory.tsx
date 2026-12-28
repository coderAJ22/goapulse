"use client";

import { useEffect, useMemo, useState } from "react";
import { LayoutGrid, Leaf, Map as MapIcon, Search, X } from "lucide-react";
import type { Facility, PlaceCategory, PressureSnapshot, Zone } from "@/types/database";
import { cn } from "@/lib/utils/cn";
import { PLACE_CATEGORIES } from "./lib/category-map";
import type { EnrichedPlace } from "./lib/explore-api";
import { getSavedPlaceIds, toggleSavedPlaceId } from "./lib/local-storage";
import { ExploreMapWrapper } from "./explore-map-wrapper";
import { PlaceCard } from "./place-card";

interface ExploreDirectoryProps {
  center: [number, number];
  zoom: number;
  zones: Zone[];
  places: EnrichedPlace[];
  facilities: Facility[];
  pressureSnapshots: PressureSnapshot[];
}

type ViewMode = "list" | "map";

export function ExploreDirectory({
  center,
  zoom,
  zones,
  places,
  facilities,
  pressureSnapshots,
}: ExploreDirectoryProps) {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<PlaceCategory | "all">("all");
  const [selectedZoneId, setSelectedZoneId] = useState<string>("all");
  const [alternativesOnly, setAlternativesOnly] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [selectedMapPlaceId, setSelectedMapPlaceId] = useState<string | null>(null);

  useEffect(() => {
    setSavedIds(getSavedPlaceIds());
  }, []);

  const availableCategories = useMemo(() => {
    const present = new Set(places.map((p) => p.category));
    return PLACE_CATEGORIES.filter((c) => present.has(c.value));
  }, [places]);

  const filteredPlaces = useMemo(() => {
    const q = query.trim().toLowerCase();
    return places.filter((place) => {
      if (selectedCategory !== "all" && place.category !== selectedCategory) {
        return false;
      }
      if (selectedZoneId !== "all" && place.zone_id !== selectedZoneId) {
        return false;
      }
      if (alternativesOnly && !place.is_alternative_candidate) {
        return false;
      }
      if (!q) return true;
      return (
        place.name.toLowerCase().includes(q) ||
        (place.description ?? "").toLowerCase().includes(q) ||
        (place.zone?.name ?? "").toLowerCase().includes(q) ||
        place.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [places, query, selectedCategory, selectedZoneId, alternativesOnly]);

  function handleToggleSave(placeId: string) {
    setSavedIds(toggleSavedPlaceId(placeId));
  }

  function clearFilters() {
    setQuery("");
    setSelectedCategory("all");
    setSelectedZoneId("all");
    setAlternativesOnly(false);
  }

  const hasActiveFilters =
    Boolean(query.trim()) ||
    selectedCategory !== "all" ||
    selectedZoneId !== "all" ||
    alternativesOnly;

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search beaches, heritage quarters, viewpoints, tags…"
              aria-label="Search destinations"
              className="h-10 w-full rounded-md border border-[var(--border)] bg-[var(--background)] pl-9 pr-3 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]/20"
            />
          </div>

          <select
            value={selectedZoneId}
            onChange={(e) => setSelectedZoneId(e.target.value)}
            aria-label="Filter by zone"
            className="h-10 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]/20"
          >
            <option value="all">All Goa zones</option>
            {zones.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.name}
              </option>
            ))}
          </select>

          <div
            className="inline-flex rounded-md border border-[var(--border)] bg-[var(--background)] p-0.5"
            role="group"
            aria-label="Toggle list or map view"
          >
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors",
                viewMode === "list"
                  ? "bg-[var(--surface)] text-[var(--foreground)] shadow-sm"
                  : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode("map")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors",
                viewMode === "map"
                  ? "bg-[var(--surface)] text-[var(--foreground)] shadow-sm"
                  : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              )}
            >
              <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Map
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              selectedCategory === "all"
                ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            )}
          >
            All categories
          </button>
          {availableCategories.map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => setSelectedCategory(cat.value)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                selectedCategory === cat.value
                  ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              )}
            >
              {cat.shortLabel}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setAlternativesOnly((v) => !v)}
            aria-pressed={alternativesOnly}
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              alternativesOnly
                ? "border-[#166534] bg-[#f0fdf4] text-[#166534]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            )}
          >
            <Leaf className="h-3 w-3" aria-hidden="true" />
            Calmer picks only
          </button>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
        <span>
          Showing <strong className="text-[var(--foreground)]">{filteredPlaces.length}</strong> of{" "}
          {places.length} places in Goa
        </span>
        <span>Saved locally: {savedIds.length}</span>
      </div>

      {filteredPlaces.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center">
          <p className="text-sm font-medium text-[var(--foreground)]">
            No places match your filters
          </p>
          <p className="mt-1 text-xs text-[var(--muted-foreground)]">
            Try clearing the search query or selecting all zones.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
          >
            Clear all filters
          </button>
        </div>
      ) : viewMode === "list" ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPlaces.map((place) => (
            <PlaceCard
              key={place.id}
              place={place}
              isSaved={savedIds.includes(place.id)}
              onToggleSave={handleToggleSave}
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
          <ExploreMapWrapper
            center={center}
            zoom={zoom}
            zones={zones}
            places={filteredPlaces}
            facilities={facilities}
            pressureSnapshots={pressureSnapshots}
            selectedPlaceId={selectedMapPlaceId}
            onSelectPlace={setSelectedMapPlaceId}
            heightClassName="h-[520px]"
          />
          <div className="max-h-[520px] space-y-3 overflow-y-auto pr-1">
            {filteredPlaces.map((place) => (
              <div
                key={place.id}
                onMouseEnter={() => setSelectedMapPlaceId(place.id)}
              >
                <PlaceCard
                  place={place}
                  compact
                  isSaved={savedIds.includes(place.id)}
                  onToggleSave={handleToggleSave}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
