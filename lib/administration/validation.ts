import { z } from "zod";
const id = z.string().uuid();
const target = { id, version: z.string().datetime({ offset: true }) };
const note = z.string().trim().max(1200).nullable();
export const editSchema = z.discriminatedUnion("table", [
  z
    .object({
      ...target,
      table: z.literal("profiles"),
      role: z.enum(["admin", "tourist", "authority", "field_worker"]),
      assigned_destination_id: id.nullable(),
      assigned_zone_id: id.nullable(),
    })
    .strict(),
  z.object({ ...target, table: z.literal("destinations"), description: note }).strict(),
  z
    .object({
      ...target,
      table: z.literal("zones"),
      recommended_capacity: z.number().int().min(1).max(10000000),
    })
    .strict(),
  z
    .object({
      ...target,
      table: z.literal("places"),
      name: z.string().trim().min(1).max(140),
      description: note,
      best_visit_window: z.string().trim().max(120).nullable(),
      is_alternative_candidate: z.boolean(),
    })
    .strict(),
  z
    .object({
      ...target,
      table: z.literal("facilities"),
      status: z.enum(["operational", "degraded", "offline", "unknown"]),
      capacity_notes: note,
    })
    .strict(),
]);
export type Edit = z.infer<typeof editSchema>;
export function accessError(edit: Extract<Edit, { table: "profiles" }>, actor: string) {
  if (edit.id === actor) return "You cannot change your own administrator access.";
  if (["field_worker", "authority"].includes(edit.role)) {
    if (!edit.assigned_destination_id) return "Select a destination for this staff role.";
    if (edit.role === "authority" && edit.assigned_zone_id)
      return "An authority covers the entire destination.";
  } else if (edit.assigned_destination_id || edit.assigned_zone_id)
    return "Only staff can be assigned to a destination.";
  return null;
}
