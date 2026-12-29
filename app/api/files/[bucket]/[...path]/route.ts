import { createServerDb } from "@/lib/db/server";
import { STORAGE_BUCKET_CONFIG, type StorageBucketName } from "@/lib/db/storage";
import { apiError } from "@/lib/utils/api-response";

type Context = { params: Promise<{ bucket: string; path: string[] }> };

/** Serves an uploaded file if the storage policies let this visitor see it. */
export async function GET(_: Request, context: Context) {
  const { bucket, path } = await context.params;
  const db = await createServerDb();
  const file = Object.hasOwn(STORAGE_BUCKET_CONFIG, bucket)
    ? await db.files.read(bucket as StorageBucketName, path.join("/")).catch(() => null)
    : null;
  // The same answer for "missing" and "not allowed", so nobody can probe for files.
  if (!file) return apiError("NOT_FOUND", "File not found.");
  return new Response(new Uint8Array(file.bytes), {
    headers: { "Content-Type": file.contentType, "Cache-Control": "private, no-store" },
  });
}
