import { z } from "zod";
import type { Task, TaskEvidence, TaskStatus, UserRole } from "@/types/database";

export const incidentStatuses = [
  "reported",
  "triaged",
  "assigned",
  "in_progress",
  "resolved",
  "dismissed",
] as const;
export const categories = [
  "overcrowding",
  "waste",
  "safety",
  "infrastructure",
  "traffic",
  "environment",
  "facility_issue",
  "other",
] as const;
export const severities = ["low", "medium", "high", "critical"] as const;
export const taskStatuses = [
  "pending",
  "accepted",
  "in_progress",
  "submitted",
  "verified",
  "reopened",
  "cancelled",
] as const;
export const priorities = ["low", "medium", "high", "urgent"] as const;
const id = z.string().uuid();

export const newTask = z
  .object({
    destination_id: id,
    zone_id: id,
    incident_id: id.nullish(),
    facility_id: id.nullish(),
    recommendation_id: id.nullish(),
    assigned_to: id.nullish(),
    title: z.string().trim().min(1).max(200),
    instructions: z.string().trim().max(4000).nullish(),
    priority: z.enum(priorities),
    due_at: z.string().datetime({ offset: true }).nullish(),
  })
  .strict();

export const evidenceInput = z
  .object({
    evidence_type: z.enum(["photo", "note", "measurement", "checklist"]),
    media_url: z.string().max(255).nullish(),
    notes: z.string().trim().min(1).max(4000).nullish(),
    lat: z.number().min(-90).max(90).nullish(),
    lng: z.number().min(-180).max(180).nullish(),
  })
  .strict()
  .refine((e) => (e.lat == null) === (e.lng == null))
  .refine((e) => (e.evidence_type === "photo" ? !!e.media_url : !!e.notes && !e.media_url));

export function isPhotoPath(path: string, userId: string, taskId: string) {
  const [owner, task, file, extra] = path.split("/");
  return (
    owner === userId &&
    task === taskId &&
    extra === undefined &&
    /^[a-f0-9-]{36}\.(jpeg|jpg|png|webp)$/i.test(file ?? "")
  );
}

const workerSteps: Partial<Record<TaskStatus, TaskStatus>> = {
  pending: "accepted",
  accepted: "in_progress",
  reopened: "in_progress",
  in_progress: "submitted",
};

export function canTransition(
  task: Pick<Task, "status" | "assigned_to">,
  next: TaskStatus,
  role: UserRole,
  userId: string,
) {
  if (role === "field_worker") return task.assigned_to === userId && workerSteps[task.status] === next;
  if (role !== "authority" && role !== "admin") return false;
  if (next === "cancelled") return !["verified", "cancelled"].includes(task.status);
  return task.status === "submitted" && (next === "verified" || next === "reopened");
}

// Reopening starts a new attempt. Earlier decisions remain visible as history.
export function currentEvidence(task: Pick<Task, "started_at">, evidence: TaskEvidence[]) {
  const start = task.started_at;
  return evidence.filter((e) => !start || Date.parse(e.created_at) >= Date.parse(start));
}

export function evidenceAllows(next: TaskStatus, items: TaskEvidence[]) {
  if (next === "submitted") return items.some((e) => e.verified === null);
  if (next === "verified" || next === "reopened") {
    if (!items.length || items.some((e) => e.verified === null)) return false;
    return next === "verified" ? items.every((e) => e.verified) : items.some((e) => !e.verified);
  }
  return true;
}
