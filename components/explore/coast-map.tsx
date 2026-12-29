"use client";
import { useState } from "react";
import Link from "next/link";
import { ChartNoAxesCombined, MapPin, Maximize2, Minus, Plus } from "lucide-react";
import type { ZoneAnalysis } from "@/types/intelligence";
import type { EnrichedPlace } from "./lib/explore-api";
import coast from "@/components/command/goa.webp";

// Coordinates of the bundled OpenFreeMap raster in Web Mercator at zoom 11.
function position(lat: number, lng: number) {
  const x = ((lng + 180) / 360) * 2048 - 1440;
  const y = (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) * 1024 - 933;
  return { left: (x / 8) * 100 + "%", top: (y / 7) * 100 + "%" };
}
export function CoastMap({
  places,
  zones,
  initialHeat = false,
}: {
  places: EnrichedPlace[];
  zones: ZoneAnalysis[];
  initialHeat?: boolean;
}) {
  const [heat, setHeat] = useState(initialHeat);
  const [zoom, setZoom] = useState(1);
  return (
    <div className="pp-map">
      <div className="pp-switch">
        {[false, true].map((h) => (
          <button key={String(h)} aria-pressed={heat === h} onClick={() => setHeat(h)}>
            {h ? (
              <>
                <ChartNoAxesCombined size={16} /> Heatmap
              </>
            ) : (
              <>
                <MapPin size={16} /> Map view
              </>
            )}
          </button>
        ))}
      </div>
      <div className="pp-raster">
        <div
          className="pp-terrain"
          style={{ backgroundImage: "url(" + coast.src + ")", transform: "scale(" + zoom + ")" }}
        >
          <i className="pp-sea">Arabian Sea</i>
          <span className="pp-goa">Goa</span>
          {heat
            ? zones
                .filter((z) => z.score !== null)
                .map((z) => (
                  <Link
                    key={z.zone_id}
                    href={"/explore?zone=" + z.slug}
                    style={position(z.center_lat, z.center_lng)}
                    data-zone={z.slug}
                    className="pp-hot"
                    data-pressure={z.level}
                    title={z.name + " · " + z.score + "/100"}
                  >
                    <span>{z.score}</span>
                  </Link>
                ))
            : places.map((p) => (
                <Link
                  key={p.id}
                  className="pp-pin"
                  data-slug={p.slug}
                  style={position(p.lat, p.lng)}
                  href={"/explore/places/" + p.slug}
                  title={p.name}
                >
                  <span>{p.name.split(" Latin")[0]}</span>
                </Link>
              ))}
        </div>
        <Link
          className="pp-enlarge"
          title="Open interactive map"
          aria-label="Open interactive map"
          href="/explore/map"
        >
          <Maximize2 size={17} />
        </Link>
        <div className="pp-zoom">
          <button
            disabled={zoom >= 1.25}
            aria-label="Zoom in"
            onClick={() => setZoom((z) => z + 0.125)}
          >
            <Plus size={18} />
          </button>
          <button
            disabled={zoom <= 1}
            aria-label="Zoom out"
            onClick={() => setZoom((z) => z - 0.125)}
          >
            <Minus size={18} />
          </button>
        </div>
        <div className="pp-credit">
          <a href="https://openfreemap.org/">OpenFreeMap</a> ·{" "}
          <a href="https://openmaptiles.org/">OpenMapTiles</a> ·{" "}
          <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>
        </div>
      </div>
    </div>
  );
}
