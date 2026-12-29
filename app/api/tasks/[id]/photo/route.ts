import { getTask, handle, OperationError, staff, uuid, type Context } from "@/app/api/tasks/_lib/http";
import { buildStorageObjectPath, STORAGE_BUCKETS, validateStorageFile } from "@/lib/db/storage";
import { apiSuccess } from "@/lib/utils/api-response";

/** Saves a completion photo and returns its path, to be sent with the evidence. */
export function POST(request: Request, context: Context) {
  return handle(staff, async (auth) => {
    const task = await getTask(auth, uuid.parse((await context.params).id));
    if (task.status !== "in_progress") throw new OperationError("CONFLICT", "Start work before adding evidence.");
    const file = await request
      .formData()
      .then((form) => form.get("photo"))
      .catch(() => null);
    if (!(file instanceof File)) throw new OperationError("BAD_REQUEST", "Choose a photo to upload.");
    if (
      !file.type.startsWith("image/") ||
      file.size > 5 * 1024 * 1024 ||
      !validateStorageFile(STORAGE_BUCKETS.TASK_EVIDENCE, file).ok
    )
      throw new OperationError("VALIDATION_ERROR", "Use a JPEG, PNG or WebP up to 5 MB.");
    const path = buildStorageObjectPath({ ownerId: auth.user.id, scope: task.id, mimeType: file.type });
    await auth.db.files.save(STORAGE_BUCKETS.TASK_EVIDENCE, path, file.type, new Uint8Array(await file.arrayBuffer()));
    return apiSuccess({ path }, "Photo saved", { status: 201 });
  });
}
