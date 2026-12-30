import assert from "node:assert/strict";
import test from "node:test";
import { accessError, editSchema } from "../lib/administration/validation.ts";

const id = "00000000-0000-0000-0000-000000000001";
const actor = "00000000-0000-0000-0000-000000000004";
const target = { id, version: "2026-09-24T10:09:08.000+00:00" };
const profile = {
  ...target,
  table: "profiles",
  role: "tourist",
  assigned_zone_id: null,
  assigned_destination_id: null,
} as const;

test("Administrators cannot change their own permissions", () => {
  assert.match(accessError(profile, id) ?? "", /own/);
  assert.equal(accessError({ ...profile, role: "admin" }, actor), null);
});
test("Only staff can receive valid destination and zone assignments", () => {
  assert.ok(accessError({ ...profile, role: "field_worker" }, actor));
  assert.ok(accessError({ ...profile, assigned_destination_id: id }, actor));
  const staff = { ...profile, assigned_destination_id: id, assigned_zone_id: id };
  assert.ok(accessError({ ...staff, role: "authority" }, actor));
  assert.equal(accessError({ ...staff, role: "field_worker" }, actor), null);
});
test("Edits require record identity, version, and explicitly allowed fields", () => {
  assert.equal(editSchema.safeParse(profile).success, true);
  for (const input of [
    { ...profile, email: "another@example.test" },
    { ...profile, role: "owner" },
    { ...profile, version: undefined },
    { ...profile, id: "" },
    { ...profile, table: "tasks" },
  ]) {
    assert.equal(editSchema.safeParse(input).success, false);
  }
});
test("Zone capacity must be a bounded positive integer", () => {
  const zone = { ...target, table: "zones" };
  for (const capacity of [0, -1, 20.5, "50", 10000001])
    assert.equal(editSchema.safeParse({ ...zone, recommended_capacity: capacity }).success, false);
  assert.ok(editSchema.safeParse({ ...zone, recommended_capacity: 2500 }).success);
});
test("Facility edits restrict operating state and leave check timestamps to the server", () => {
  const item = { ...target, table: "facilities", capacity_notes: null, status: "operational" };
  assert.ok(editSchema.safeParse(item).success);
  assert.equal(editSchema.safeParse({ ...item, status: "closed" }).success, false);
  assert.equal(editSchema.safeParse({ ...item, last_checked_at: target.version }).success, false);
});
test("Visitor guides require a name and disallow slug changes", () => {
  const item = {
    ...target,
    table: "places",
    description: null,
    name: "Baga Beach",
    best_visit_window: null,
    is_alternative_candidate: false,
  };
  assert.ok(editSchema.safeParse(item).success);
  assert.equal(editSchema.safeParse({ ...item, name: "    " }).success, false);
  assert.equal(editSchema.safeParse({ ...item, slug: "free-form" }).success, false);
});
