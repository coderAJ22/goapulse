import {
  activeIncident,
  activeTask,
  label,
  personName,
  roles,
  time,
  zoneLabel,
  type Tables,
  type Snapshot,
} from "@/lib/administration/model";
export type Kind = keyof Tables;
export type Entry = {
  id: string;
  table: Kind;
  title: string;
  sub: string;
  state: string;
  area: string;
  updated: string | null;
  priority?: string;
  image?: string | null;
  attention?: number;
};
export const kinds: Record<Kind, string> = {
  profiles: "Person",
  destinations: "Destination",
  zones: "Zone",
  places: "Place",
  facilities: "Facility",
  incidents: "Incident",
  tasks: "Task",
};
export function records(d: Snapshot, scope: string) {
  const zone = (id: string | null) =>
    zoneLabel(d.zones.find((z) => z.id === id)?.name || "All zones");
  const region = (id: string | null) => d.destinations.find((x) => x.id === id)?.name || "Platform";
  const applies = (item: { destination_id: string }) => !scope || item.destination_id === scope;
  const areas = d.destinations.filter((x) => !scope || x.id === scope);
  const local = d.mode === "sample";
  const result: Entry[] = [];
  const stamp = (v: string) => v || null;
  for (const p of d.profiles) {
    if (scope && p.assigned_destination_id && p.assigned_destination_id !== scope) continue;
    result.push({
      id: p.id,
      table: "profiles",
      title: personName(p),
      sub: p.email,
      state: roles[p.role],
      area: p.assigned_zone_id ? zone(p.assigned_zone_id) : region(p.assigned_destination_id),
      updated: stamp(p.updated_at),
    });
  }
  for (const item of areas)
    result.push({
      id: item.id,
      table: "destinations",
      title: item.name,
      sub: item.country,
      state: "Active",
      area: region(item.id),
      updated: stamp(item.updated_at),
    });
  for (const z of d.zones.filter(applies))
    result.push({
      id: z.id,
      table: "zones",
      title: z.name,
      sub: region(z.destination_id),
      state: z.recommended_capacity?.toLocaleString("en-IN") || "Unset",
      area: region(z.destination_id),
      updated: stamp(z.updated_at),
    });
  for (const p of d.places.filter(applies))
    result.push({
      id: p.id,
      table: "places",
      title: p.name,
      sub: label(p.category),
      state: p.is_alternative_candidate ? "Calmer pick" : "Standard",
      area: zone(p.zone_id),
      updated: stamp(p.updated_at),
      image: p.image_url,
    });
  for (const f of d.facilities.filter(applies))
    result.push({
      id: f.id,
      table: "facilities",
      title: f.name,
      sub: label(f.facility_type),
      state: label(f.status),
      area: zone(f.zone_id),
      updated: f.last_checked_at || (!local ? stamp(f.updated_at) : null),
      attention: f.status === "offline" ? 1 : f.status === "degraded" ? 4 : undefined,
    });
  for (const i of d.incidents.filter(applies))
    result.push({
      id: i.id,
      table: "incidents",
      title: i.title,
      sub: zone(i.zone_id),
      state: label(i.status),
      area: zone(i.zone_id),
      updated: i.updated_at || i.created_at,
      priority: label(i.severity),
      attention: activeIncident(i)
        ? { critical: 0, high: 2, medium: 5, low: 7 }[i.severity]
        : undefined,
    });
  for (const t of d.tasks.filter(applies)) {
    const worker = d.profiles.find((x) => x.id === t.assigned_to);
    result.push({
      id: t.id,
      table: "tasks",
      title: t.title,
      sub: worker ? personName(worker) : "Unassigned",
      state: label(t.status),
      area: zone(t.zone_id),
      updated: t.updated_at || t.created_at,
      priority: label(t.priority),
      attention: activeTask(t)
        ? t.priority === "urgent"
          ? 1
          : t.status === "submitted"
            ? 3
            : 6
        : undefined,
    });
  }
  return result;
}
export function csvFile(rows: Entry[], section: string) {
  const quote = (s: string) =>
    '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"';
  const lines = [
    ["Type", "Name", "Detail", "Area", "Status or value", "Priority", "Updated (IST)"],
    ...rows.map((r) => [
      kinds[r.table],
      r.title,
      r.sub,
      r.area,
      r.state,
      r.priority || "",
      r.updated ? time(r.updated) : "",
    ]),
  ];
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", lines.map((row) => row.map(quote).join(",")).join("\r\n")], {
      type: "text/csv;charset=utf-8",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "GOA-Pulse-" + section.replace(/\W+/g, "-") + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
