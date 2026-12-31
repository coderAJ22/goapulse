import type {
  Destination,
  Facility,
  Incident,
  Place,
  PressureSnapshot,
  Profile,
  Task,
  Zone,
} from "@/types/database";

export type Tables = {
  profiles: Pick<
    Profile,
    | "id"
    | "email"
    | "full_name"
    | "role"
    | "assigned_destination_id"
    | "assigned_zone_id"
    | "created_at"
    | "updated_at"
  >;
  destinations: Pick<
    Destination,
    "id" | "name" | "slug" | "country" | "description" | "updated_at" | "is_demo"
  >;
  zones: Pick<Zone, "id" | "destination_id" | "name" | "recommended_capacity" | "updated_at">;
  places: Pick<
    Place,
    | "id"
    | "destination_id"
    | "zone_id"
    | "name"
    | "slug"
    | "description"
    | "category"
    | "best_visit_window"
    | "is_alternative_candidate"
    | "image_url"
    | "updated_at"
  >;
  facilities: Pick<
    Facility,
    | "id"
    | "destination_id"
    | "zone_id"
    | "name"
    | "facility_type"
    | "status"
    | "capacity_notes"
    | "last_checked_at"
    | "updated_at"
  >;
  incidents: Pick<
    Incident,
    | "id"
    | "destination_id"
    | "zone_id"
    | "title"
    | "description"
    | "status"
    | "severity"
    | "created_at"
    | "updated_at"
    | "is_demo"
  >;
  tasks: Pick<
    Task,
    | "id"
    | "destination_id"
    | "zone_id"
    | "title"
    | "instructions"
    | "status"
    | "priority"
    | "assigned_to"
    | "incident_id"
    | "created_at"
    | "updated_at"
    | "due_at"
    | "is_demo"
  >;
};
export type Reading = Pick<
  PressureSnapshot,
  "zone_id" | "pressure_score" | "recorded_at" | "source" | "confidence" | "is_demo"
>;
import type { AuditEntry } from "./audit-log";

export type { AuditEntry };

export type Snapshot = { [K in keyof Tables]: Tables[K][] } & {
  readings: Reading[];
  auditLog?: AuditEntry[];
  mode: "sample" | "connected";
  actor: { id: string; name: string };
  catalogWrite: boolean;
  captured: string;
  partial: string[];
};
export const sections = [
  "Overview",
  "People & roles",
  "Destinations",
  "Facilities",
  "Incidents",
  "Field tasks",
  "Activity",
  "System health",
] as const;
export type Section = (typeof sections)[number];
export const roles = {
  tourist: "Tourist",
  field_worker: "Field worker",
  authority: "Authority",
  admin: "Administrator",
};
export const activeTask = (t: Tables["tasks"]) => !["verified", "cancelled"].includes(t.status);
export const activeIncident = (i: Tables["incidents"]) =>
  !["resolved", "dismissed"].includes(i.status);
export const personName = (p: Tables["profiles"]) => p.full_name?.trim() || p.email;
export const zoneLabel = (s: string) => s.split(" (")[0];
export const label = (s: string) => s.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
export const time = (d: string, day = true) =>
  new Date(d).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    ...(day ? { day: "numeric", month: "short" } : {}),
    hour: "numeric",
    minute: "2-digit",
  });
