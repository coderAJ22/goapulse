import type { SupabaseClient } from "@supabase/supabase-js";

export const STORAGE_BUCKETS = {
  INCIDENT_PHOTOS: "incident-photos",
  TASK_EVIDENCE: "task-evidence",
  PLACE_MEDIA: "place-media",
} as const;

export type StorageBucketName =
  (typeof STORAGE_BUCKETS)[keyof typeof STORAGE_BUCKETS];

export interface StorageBucketConfig {
  name: StorageBucketName;
  isPublic: boolean;
  maxBytes: number;
  allowedMimeTypes: readonly string[];
}

export const STORAGE_BUCKET_CONFIG: Record<
  StorageBucketName,
  StorageBucketConfig
> = {
  "incident-photos": {
    name: "incident-photos",
    isPublic: false,
    maxBytes: 5 * 1024 * 1024, // 5 MB
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
  },
  "task-evidence": {
    name: "task-evidence",
    isPublic: false,
    maxBytes: 10 * 1024 * 1024, // 10 MB
    allowedMimeTypes: [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ],
  },
  "place-media": {
    name: "place-media",
    isPublic: true,
    maxBytes: 5 * 1024 * 1024, // 5 MB
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
  },
};

const MIME_TO_EXTENSION: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export interface UploadValidationResult {
  ok: boolean;
  error?: string;
}

export function validateStorageFile(
  bucket: StorageBucketName,
  file: { type: string; size: number }
): UploadValidationResult {
  const config = STORAGE_BUCKET_CONFIG[bucket];

  if (!config.allowedMimeTypes.includes(file.type)) {
    return {
      ok: false,
      error: `Unsupported file type "${file.type}". Allowed: ${config.allowedMimeTypes.join(", ")}.`,
    };
  }

  if (file.size <= 0 || file.size > config.maxBytes) {
    const maxMb = Math.round(config.maxBytes / (1024 * 1024));
    return {
      ok: false,
      error: `File size must be between 1 byte and ${maxMb} MB.`,
    };
  }

  return { ok: true };
}

function sanitizeSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
}

/**
 * Builds an RLS-compliant storage object path scoped to the uploading user ID.
 * Convention matches 0003_storage_buckets.sql:
 * - incident-photos: <userId>/<uniqueId>.<ext>
 * - task-evidence:   <userId>/<taskId>/<uniqueId>.<ext>
 * - place-media:     <userId>/<scope>/<uniqueId>.<ext>
 */
export function buildStorageObjectPath(options: {
  ownerId: string;
  mimeType: string;
  scope?: string;
  uniqueId?: string;
}): string {
  const owner = sanitizeSegment(options.ownerId);
  if (!owner) {
    throw new Error("A valid ownerId is required to build a storage path.");
  }

  const ext = MIME_TO_EXTENSION[options.mimeType] ?? "bin";
  const fileId = sanitizeSegment(options.uniqueId ?? crypto.randomUUID());
  const scope = options.scope ? sanitizeSegment(options.scope) : "";

  return scope ? `${owner}/${scope}/${fileId}.${ext}` : `${owner}/${fileId}.${ext}`;
}

/**
 * Generates a time-limited signed URL for private buckets.
 * Do not use public URLs for incident-photos or task-evidence.
 */
export async function createSignedMediaUrl(
  supabase: SupabaseClient,
  bucket: StorageBucketName,
  objectPath: string,
  expiresInSeconds = 3600
): Promise<{ url: string | null; error: string | null }> {
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(objectPath, expiresInSeconds);

  if (error || !data?.signedUrl) {
    return {
      url: null,
      error: error?.message ?? "Unable to generate signed media URL.",
    };
  }

  return { url: data.signedUrl, error: null };
}

