import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { Expand, Layers3 } from "lucide-react";
import { Card } from "@/components/shared/ui/card";
import { Button } from "@/components/shared/ui/button";
import { isOpen, type Intelligence, type Operations } from "@/components/command/data";
import { label, Filter, Empty } from "@/components/command/ui";
import { StatusBadge } from "@/components/shared/status-badge";

const MapView = dynamic(() => import("@/components/command/map").then((m) => m.MapView), {
  ssr: false,
  loading: () => <p className="p-6 text-muted-foreground">Loading map…</p>,
});
const levels = ["low", "moderate", "elevated", "high", "critical"];
const dots = ["bg-green-700", "bg-blue-600", "bg-yellow-600", "bg-orange-700", "bg-red-700"];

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
  const [zone, setZone] = useState("");
  const [pressure, setPressure] = useState("");
  const [showIncidents, setIncidents] = useState(!expand);
  const [showFacilities, setFacilities] = useState(!expand);
  const layers = useMemo(() => {
    const readings = intel?.readings ?? [];
    const zones = data.zones.filter(
      (z) =>
        (!zone || z.id === zone) &&
        (!pressure || readings.find((r) => r.zone_id === z.id)?.snapshot?.pressure_level === pressure),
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
    <Card className="flex min-w-0 flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        {expand ? (
          <>
            <h2 className="font-semibold">Destination map</h2>
            <Button variant="outline" size="sm" onClick={expand}>
              <Expand size={14} />
              Expand
            </Button>
          </>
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
                  className="size-4 accent-teal-700"
                  type="checkbox"
                  checked={showIncidents}
                  onChange={(e) => setIncidents(e.target.checked)}
                />
                <span className="size-2.5 rounded-full bg-rose-700" />
                Active incidents
              </label>
              <label className="flex items-center gap-2">
                <input
                  className="size-4 accent-teal-700"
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
          <MapView {...layers} destination={data.destination} onZone={onZone} onIncident={onIncident} />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t px-4 py-3 text-xs text-muted-foreground">
        {levels.map((level, i) => (
          <span key={level} className="flex items-center gap-1.5">
            <span className={"size-2.5 rounded-full " + dots[i]} />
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
              return (
                <button
                  key={z.id}
                  className="flex w-full items-center justify-between gap-2 rounded-md p-2 text-left hover:bg-surface-muted"
                  onClick={() => onZone(z.id)}
                >
                  {z.name} {s ? <StatusBadge level={s.pressure_level} score={s.pressure_score} /> : "—"}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}
