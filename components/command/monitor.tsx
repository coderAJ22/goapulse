import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { Expand, Layers3, MapPin, ChartArea } from "lucide-react";
import { Card } from "@/components/shared/ui/card";

import { isOpen, type Intelligence, type Operations } from "@/components/command/data";
import { label, Filter, Empty } from "@/components/command/ui";
import { StatusBadge } from "@/components/shared/status-badge";
import { ZonePulse } from "@/components/intelligence/zone-briefing";

const MapView = dynamic(() => import("@/components/command/map").then((m) => m.MapView), {
  ssr: false,
  loading: () => <p className="p-6 text-muted-foreground">Loading map…</p>,
});
const levels = ["low", "moderate", "elevated", "high", "critical"];

export function Monitor({
  data,
  intel,
  expand,
  onIncident,
  onZone,
}: {
  data: Operations;
  intel?: Intelligence;
  expand?: () => void;
  onIncident: (id: string) => void;
  onZone: (id: string) => void;
}) {
  const [heat, setHeat] = useState(false);
  const [zone, setZone] = useState("");
  const [pressure, setPressure] = useState("");
  const [showIncidents, setIncidents] = useState(!expand);
  const [showFacilities, setFacilities] = useState(!expand);
  const layers = useMemo(() => {
    const readings = intel?.readings ?? [];
    const zones = data.zones.filter(
      (z) =>
        (!zone || z.id === zone) &&
        (!pressure ||
          readings.find((r) => r.zone_id === z.id)?.snapshot?.pressure_level === pressure),
    );
    const includes = (item: { zone_id: string }) => zones.some((z) => z.id === item.zone_id);
    return {
      zones,
      readings,
      incidents: showIncidents ? data.incidents.filter((i) => isOpen(i) && includes(i)) : [],
      facilities: showFacilities ? data.facilities.filter(includes) : [],
    };
  }, [data, intel, zone, pressure, showIncidents, showFacilities]);
  return (
    <Card
      className="ops-map flex min-w-0 flex-col overflow-hidden"
      data-mini={!!expand}
      data-heat={heat}
    >
      <div
        className={
          expand
            ? "ops-bar"
            : "flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3"
        }
      >
        {expand ? (
          <div className="ops-map-tools" role="group" aria-label="Destination map">
            <button aria-pressed={!heat} onClick={() => setHeat(false)}>
              <MapPin size={17} />
              Map view
            </button>
            <button aria-pressed={heat} onClick={() => setHeat(true)}>
              <ChartArea size={17} />
              Heatmap
            </button>
            <button aria-label="Expand map" title="Expand map" onClick={expand}>
              <Expand size={16} />
            </button>
          </div>
        ) : (
          <>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              <Filter title="All zones" options={data.zones} value={zone} change={setZone} />
              <Filter
                title="All pressure levels"
                options={levels}
                value={pressure}
                change={setPressure}
              />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
              <Layers3 size={16} />
              <label className="flex items-center gap-2">
                <input
                  className="size-4 accent-primary"
                  type="checkbox"
                  checked={showIncidents}
                  onChange={(e) => setIncidents(e.target.checked)}
                />
                <span className="size-2.5 rounded-full bg-rose-700" />
                Active incidents
              </label>
              <label className="flex items-center gap-2">
                <input
                  className="size-4 accent-primary"
                  type="checkbox"
                  checked={showFacilities}
                  onChange={(e) => setFacilities(e.target.checked)}
                />
                <span className="size-2.5 rounded-full bg-slate-700" />
                Facilities
              </label>
            </div>
          </>
        )}
      </div>
      <div className={expand ? "min-h-72 flex-1" : "h-[58dvh] min-h-80"}>
        {!layers.zones.length && (pressure || zone) ? (
          <Empty>No zones match these filters.</Empty>
        ) : (
          <MapView
            overview={!!expand}
            {...layers}
            destination={data.destination}
            onZone={onZone}
            onIncident={onIncident}
          />
        )}
      </div>
      {heat && <p className="ops-heat-note">Colour shows pressure at each zone centre.</p>}
      <div className="ops-key">
        {levels.map((level) => (
          <span key={level} className="flex items-center gap-1.5">
            <i className="ops-dot" data-level={level} />
            {label(level)}
          </span>
        ))}
        {layers.incidents.some((i) => i.lat === null || i.lng === null) && (
          <span>Reports without coordinates are listed under Incidents.</span>
        )}
      </div>
      {!expand && (
        <div className="grid gap-4 border-t p-4 sm:grid-cols-2">
          <div>
            <h2 className="mb-1 font-semibold">
              {data.destination.name} · {data.destination.region}, {data.destination.country}
            </h2>
            <p className="leading-6 text-muted-foreground">{data.destination.description}</p>
          </div>
          <div>
            {layers.zones.map((z) => {
              const s = intel?.readings.find((r) => r.zone_id === z.id)?.snapshot;
              const brief = intel?.briefing?.zones.find((b) => b.zone_id === z.id);
              return (
                <button
                  key={z.id}
                  className="block w-full space-y-1 rounded-md p-2 text-left hover:bg-surface-muted"
                  onClick={() => onZone(z.id)}
                >
                  <span className="font-medium">{z.name}</span>
                  {brief ? (
                    <ZonePulse brief={brief} />
                  ) : s ? (
                    <StatusBadge level={s.pressure_level} score={s.pressure_score} />
                  ) : (
                    " —"
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}
