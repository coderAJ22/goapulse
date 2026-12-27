import test from "node:test";
import assert from "node:assert/strict";
import {
  canTransition,
  currentEvidence,
  evidenceAllows,
  evidenceInput,
  isPhotoPath,
  newTask,
  taskStatuses,
} from "../app/api/tasks/_lib/workflow.ts";
import type { TaskEvidence } from "../types/database.ts";

const worker = "00000000-0000-0000-0000-000000000001";
const taskId = "99999999-9999-9999-9999-000000000002";
const assignment = { assigned_to: worker, status: "pending" } as const;

test("only the assignee can accept, start and submit a task in order", () => {
  assert.ok(canTransition(assignment, "accepted", "field_worker", worker));
  assert.ok(canTransition({ ...assignment, status: "accepted" }, "in_progress", "field_worker", worker));
  assert.ok(
    canTransition({ ...assignment, status: "in_progress" }, "submitted", "field_worker", worker),
  );
  assert.ok(canTransition({ ...assignment, status: "reopened" }, "in_progress", "field_worker", worker));
  assert.equal(canTransition(assignment, "submitted", "field_worker", worker), false);
  assert.equal(canTransition(assignment, "accepted", "field_worker", "other"), false);
  assert.equal(canTransition(assignment, "accepted", "tourist", worker), false);
});

test("review is reserved for managers and submitted tasks, terminal tasks stay closed", () => {
  for (const status of taskStatuses) {
    for (const next of ["verified", "reopened"] as const) {
      assert.equal(canTransition({ ...assignment, status }, next, "field_worker", worker), false);
      assert.equal(
        canTransition({ ...assignment, status }, next, "authority", "reviewer"),
        status === "submitted",
      );
      assert.equal(
        canTransition({ ...assignment, status }, next, "admin", "reviewer"),
        status === "submitted",
      );
    }
    for (const end of ["verified", "cancelled"] as const) {
      assert.equal(canTransition({ ...assignment, status: end }, status, "admin", "reviewer"), false);
    }
  }
});

test("a review decision cannot reuse evidence from a previous attempt", () => {
  const earlier = { created_at: "2026-10-01T01:29:00Z", verified: false } as TaskEvidence;
  const pending = { created_at: "2026-10-01T02:01:00Z", verified: null } as TaskEvidence;
  const approved = { ...pending, verified: true };
  const task = { started_at: "2026-10-01T02:00:00Z" };
  assert.deepEqual(currentEvidence(task, [earlier, pending]), [pending]);
  assert.equal(evidenceAllows("submitted", currentEvidence(task, [earlier])), false);
  assert.ok(evidenceAllows("submitted", [pending]));
  assert.equal(evidenceAllows("verified", []), false);
  assert.equal(evidenceAllows("verified", [pending, approved]), false);
  assert.equal(evidenceAllows("verified", [earlier, approved]), false);
  assert.ok(evidenceAllows("verified", [approved]));
  assert.equal(evidenceAllows("reopened", [pending, earlier]), false);
  assert.ok(evidenceAllows("reopened", [earlier, approved]));
});

test("new tasks accept shared seed UUIDs and reject client-controlled fields", () => {
  const data = {
    destination_id: "11111111-1111-1111-1111-111111111111",
    zone_id: "22222222-2222-2222-2222-000000000001",
    priority: "urgent",
    title: "  Clear walkway  ",
    assigned_to: worker,
  };
  assert.equal(newTask.parse(data).title, "Clear walkway");
  for (const invalid of [
    { status: "verified" },
    { assigned_by: worker },
    { is_demo: false },
    { title: " " },
    { due_at: "tomorrow" },
    { priority: "critical" },
  ]) {
    assert.equal(newTask.safeParse({ ...data, ...invalid }).success, false);
  }
});

test("evidence requires content, valid coordinates and a photo scoped to its submitter and task", () => {
  const path = worker + "/" + taskId + "/" + crypto.randomUUID() + ".jpg";
  assert.ok(isPhotoPath(path, worker, taskId));
  assert.ok(
    evidenceInput.safeParse({ evidence_type: "photo", media_url: path, notes: "Complete" }).success,
  );
  assert.ok(evidenceInput.safeParse({ evidence_type: "note", notes: "Done" }).success);
  assert.equal(isPhotoPath(path, "other", taskId), false);
  assert.equal(isPhotoPath(path, worker, "different"), false);
  assert.equal(isPhotoPath("https://example.com/p.jpg", worker, taskId), false);
  assert.equal(isPhotoPath(path + "/more", worker, taskId), false);
  for (const invalid of [
    { evidence_type: "photo" },
    { evidence_type: "note", notes: " " },
    { verified: true },
    { lat: 92, lng: 18 },
    { lat: 10 },
  ]) {
    assert.equal(
      evidenceInput.safeParse({ evidence_type: "note", notes: "Done", ...invalid }).success,
      false,
    );
  }
});
