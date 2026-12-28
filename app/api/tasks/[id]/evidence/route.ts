import { apiSuccess } from "@/lib/utils/api-response";
import {
  body,
  getTask,
  handle,
  OperationError,
  read,
  staff,
  uuid,
  type Context,
} from "@/app/api/tasks/_lib/http";
import { evidenceInput, isPhotoPath } from "@/app/api/tasks/_lib/workflow";

export function POST(request: Request, context: Context) {
  return handle(staff, async (auth) => {
    const task = await getTask(auth, uuid.parse((await context.params).id));
    if (task.status !== "in_progress")
      throw new OperationError("CONFLICT", "Start work before adding evidence.");
    const input = evidenceInput.parse(await body(request));
    if (input.media_url) {
      if (!isPhotoPath(input.media_url, auth.user.id, task.id))
        throw new OperationError("VALIDATION_ERROR", "Invalid task photo path.");
      const file = await auth.supabase.storage.from("task-evidence").info(input.media_url);
      if (file.error || !file.data)
        throw new OperationError("VALIDATION_ERROR", "The uploaded photo is unavailable.");
      if (
        !["image/jpeg", "image/png", "image/webp"].includes(
          file.data.contentType ?? file.data.metadata?.mimetype ?? "",
        ) ||
        (file.data.size ?? file.data.metadata?.size ?? Infinity) > 5 * 1024 * 1024
      )
        throw new OperationError("VALIDATION_ERROR", "Use a JPEG, PNG or WebP up to 5 MB.");
    }
    const item = read(
      await auth.supabase
        .from("task_evidence")
        .insert({
          ...input,
          task_id: task.id,
          submitted_by: auth.user.id,
        })
        .select("*")
        .single(),
    );
    return apiSuccess(item, "Evidence saved", { status: 201 });
  });
}
