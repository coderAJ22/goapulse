"use client";
import { useState, useEffect, useRef } from "react";
import { SlidersHorizontal, MapPin, Check, X, Map as MapIcon, LayoutGrid } from "lucide-react";
import { CoastHero } from "@/components/shared/coast-hero";
import { CoastSearch } from "@/components/shared/coast-search";
import { ExploreSubnav } from "./explore-subnav";
import { FixtureBanner } from "./fixture-banner";
import { CoastMap } from "./coast-map";
import { PlaceCard } from "./place-card";
import { PLACE_CATEGORIES, FACILITY_TYPE_LABEL } from "./lib/category-map";
import { getSavedPlaceIds, toggleSavedPlaceId } from "./lib/local-storage";
import type { ZoneAnalysis } from "@/types/intelligence";
import type { FacilityType } from "@/types/database";
import type { EnrichedPlace, ExploreDataProvenance } from "./lib/explore-api";

function toggle<T>(items: T[], item: T) {
  return items.includes(item) ? items.filter((t) => t !== item) : [...items, item];
}
export function ExploreDirectory({
  query,
  region,
  places,
  zones,
  provenance,
}: {
  query: string;
  region: string;
  places: EnrichedPlace[];
  zones: ZoneAnalysis[];
  provenance: ExploreDataProvenance;
}) {
  const [q, search] = useState(query);
  const [categories, choose] = useState<string[]>([]);
  const [zone, selectZone] = useState(region);
  const [calm, calmer] = useState(false);
  const [pressure, level] = useState("all");
  const [needs, request] = useState<FacilityType[]>([]);
  const [sort, order] = useState("Featured");
  const [saved, save] = useState<string[]>([]);
  const [filters, expand] = useState(false);
  const [map, showMap] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => save(getSavedPlaceIds()), []);
  const tags = PLACE_CATEGORIES.filter((c) => places.some((p) => p.category === c.value));
  const amenities = Array.from(
    new Set(places.flatMap((p) => p.facilities.map((f) => f.facility_type))),
  );
  const active =
    categories.length +
    needs.length +
    Number(calm) +
    Number(pressure !== "all") +
    Number(zone !== "all");
  function reset() {
    choose([]);
    selectZone("all");
    calmer(false);
    request([]);
    level("all");
    search("");
    order("Featured");
  }
  const matches = places.filter(
    (p) =>
      (!categories.length || categories.includes(p.category)) &&
      (zone === "all" || p.zone_id === zone) &&
      (!calm || p.is_alternative_candidate) &&
      (pressure === "all" || pressure === p.pressure?.pressure_level) &&
      needs.every((f) =>
        p.facilities.some((a) => a.facility_type === f && a.status !== "offline"),
      ) &&
      q
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .every((w) =>
          [
            p.name,
            p.description,
            p.zone?.name,
            ...p.tags,
            p.category,
            PLACE_CATEGORIES.find((c) => c.value === p.category)?.label,
          ]
            .join(" ")
            .toLowerCase()
            .includes(w),
        ),
  );
  if (sort === "Name") matches.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "Lowest pressure")
    matches.sort(
      (a, b) => (a.pressure?.pressure_score ?? 101) - (b.pressure?.pressure_score ?? 101),
    );
  const visible = zones.filter((z) => matches.some((p) => p.zone_id === z.zone_id));
  function jump() {
    list.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }
  return (
    <>
      <CoastHero
        title="Explore"
        accent="Goa"
        variant="discover"
        tag="Discover Goa"
        script={"Goa\nAwaits You"}
        subtitle="Discover beaches, heritage sites and quieter places to visit."
      >
        <CoastSearch
          value={q}
          onChange={search}
          onSearch={() => {
            expand(false);
            jump();
          }}
        />
      </CoastHero>
      <ExploreSubnav active="discover" />
      <div className="pp-wrap">
        <div ref={list} className="pp-directory" data-expanded={filters} data-map={map}>
          <div className="pp-mobile-tools">
            <button aria-expanded={filters} onClick={() => expand(!filters)}>
              <SlidersHorizontal size={17} /> Filters {active || ""}
            </button>
            <button
              onClick={() => {
                showMap(!map);
                expand(false);
              }}
            >
              {map ? (
                <>
                  <LayoutGrid size={17} /> List view
                </>
              ) : (
                <>
                  <MapIcon size={17} /> Map view
                </>
              )}
            </button>
          </div>
          <aside className="pp-filter">
            <h2>
              <SlidersHorizontal size={19} /> Filters <button onClick={reset}>Clear all</button>
            </h2>
            <fieldset>
              <legend>Category</legend>
              {tags.map((c) => (
                <label key={c.value}>
                  <input
                    type="checkbox"
                    checked={categories.includes(c.value)}
                    onChange={() => choose(toggle(categories, c.value))}
                  />
                  {c.shortLabel}
                </label>
              ))}
            </fieldset>
            <label>
              Zone
              <select value={zone} onChange={(e) => selectZone(e.target.value)}>
                <option value="all">All Goa</option>
                {zones.map((z) => (
                  <option key={z.zone_id} value={z.zone_id}>
                    {z.name.split(" (")[0]}
                  </option>
                ))}
              </select>
            </label>
            <fieldset>
              <legend>Pressure level</legend>
              <div className="pp-levels">
                {["all", "low", "moderate", "elevated", "high", "critical"]
                  .filter((k) => k === "all" || zones.some((z) => z.level === k))
                  .map((k) => (
                    <button key={k} onClick={() => level(k)} aria-pressed={pressure === k}>
                      {k}
                    </button>
                  ))}
              </div>
              <label>
                <input type="checkbox" checked={calm} onChange={() => calmer(!calm)} />
                Calmer picks only
              </label>
            </fieldset>
            {amenities.length > 0 && (
              <fieldset>
                <legend>Facilities</legend>
                {amenities.map((f) => (
                  <label key={f}>
                    <input
                      type="checkbox"
                      checked={needs.includes(f)}
                      onChange={() => request(toggle(needs, f))}
                    />
                    {FACILITY_TYPE_LABEL[f]}
                  </label>
                ))}
              </fieldset>
            )}
            <button
              className="pp-cta"
              onClick={() => {
                expand(false);
                jump();
              }}
            >
              <Check size={16} /> Show {matches.length} {matches.length === 1 ? "place" : "places"}
            </button>
          </aside>
          <section className="pp-results">
            <div className="pp-split pp-count">
              <span aria-live="polite">
                <MapPin size={17} /> {matches.length} of {places.length} places in Goa
              </span>
              <select value={sort} aria-label="Sort places" onChange={(e) => order(e.target.value)}>
                {["Featured", "Lowest pressure", "Name"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
            {q && (
              <button className="pp-clear" onClick={() => search("")}>
                {q} <X size={16} />
              </button>
            )}
            {!matches.length ? (
              <div className="pp-noresults">
                <h2>No matching places</h2>
                <p>Try a broader search or remove a filter.</p>
                <button onClick={reset} className="pp-cta">
                  Clear search and filters
                </button>
              </div>
            ) : (
              <div className="pp-results-grid">
                {matches.map((p) => (
                  <PlaceCard
                    key={p.id}
                    place={p}
                    isSaved={saved.includes(p.id)}
                    onToggleSave={(id) => save(toggleSavedPlaceId(id))}
                  />
                ))}
              </div>
            )}
          </section>
          <aside className="pp-directory-map">
            <CoastMap places={matches} zones={visible} />
            {map && (
              <p className="pp-mobile-count">
                {matches.length} places · Tap a place to view details
              </p>
            )}
          </aside>
        </div>
        <FixtureBanner provenance={provenance} />
      </div>
    </>
  );
}
