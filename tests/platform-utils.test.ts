import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  STORAGE_BUCKETS,
  buildStorageObjectPath,
  validateStorageFile,
} from "../lib/supabase/storage.ts";
import {
  profileUpdateSchema,
  safeRedirectPath,
  slugSchema,
} from "../lib/utils/validation-schemas.ts";

describe("platform storage utilities", () => {
  it("accepts valid incident photo uploads and rejects invalid MIME types or sizes", () => {
    assert.deepEqual(
      validateStorageFile(STORAGE_BUCKETS.INCIDENT_PHOTOS, {
        type: "image/jpeg",
        size: 1024 * 500,
      }),
      { ok: true }
    );

    const badMime = validateStorageFile(STORAGE_BUCKETS.INCIDENT_PHOTOS, {
      type: "application/x-msdownload",
      size: 1024,
    });
    assert.equal(badMime.ok, false);

    const tooLarge = validateStorageFile(STORAGE_BUCKETS.INCIDENT_PHOTOS, {
      type: "image/png",
      size: 6 * 1024 * 1024,
    });
    assert.equal(tooLarge.ok, false);
  });

  it("allows PDFs in task-evidence but not in place-media", () => {
    assert.equal(
      validateStorageFile(STORAGE_BUCKETS.TASK_EVIDENCE, {
        type: "application/pdf",
        size: 1024 * 100,
      }).ok,
      true
    );

    assert.equal(
      validateStorageFile(STORAGE_BUCKETS.PLACE_MEDIA, {
        type: "application/pdf",
        size: 1024 * 100,
      }).ok,
      false
    );
  });

  it("builds RLS-compliant storage object paths scoped to ownerId", () => {
    const incidentPath = buildStorageObjectPath({
      ownerId: "user-123",
      mimeType: "image/webp",
      uniqueId: "photo-1",
    });
    assert.equal(incidentPath, "user-123/photo-1.webp");

    const evidencePath = buildStorageObjectPath({
      ownerId: "worker_9",
      scope: "task-42",
      mimeType: "image/png",
      uniqueId: "proof-1",
    });
    assert.equal(evidencePath, "worker_9/task-42/proof-1.png");
  });
});

describe("platform validation utilities", () => {
  it("prevents open redirects in safeRedirectPath", () => {
    assert.equal(safeRedirectPath("/command"), "/command");
    assert.equal(safeRedirectPath("/explore/trips?tab=saved"), "/explore/trips?tab=saved");
    assert.equal(safeRedirectPath("https://evil.example"), "/explore");
    assert.equal(safeRedirectPath("//evil.example"), "/explore");
    assert.equal(safeRedirectPath("/\\evil.example"), "/explore");
    assert.equal(safeRedirectPath(undefined), "/explore");
  });

  it("rejects role changes in strict profileUpdateSchema", () => {
    const ok = profileUpdateSchema.safeParse({
      full_name: "Priya Naik",
      phone: "+91 9876543210",
    });
    assert.equal(ok.success, true);

    const escalationAttempt = profileUpdateSchema.safeParse({
      full_name: "Priya Naik",
      role: "admin",
    });
    assert.equal(escalationAttempt.success, false);
  });

  it("validates destination and zone slugs", () => {
    assert.equal(slugSchema.safeParse("north-coast-hub").success, true);
    assert.equal(slugSchema.safeParse("Bad Slug!").success, false);
    assert.equal(slugSchema.safeParse("").success, false);
  });

  it("rejects non-http(s) avatar URL schemes", () => {
    assert.equal(
      profileUpdateSchema.safeParse({ avatar_url: "https://example.com/a.jpg" }).success,
      true
    );
    assert.equal(
      profileUpdateSchema.safeParse({ avatar_url: "javascript:alert(1)" }).success,
      false
    );
    assert.equal(
      profileUpdateSchema.safeParse({ avatar_url: "data:image/svg+xml,<svg/>" }).success,
      false
    );
  });
});

