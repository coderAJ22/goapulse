import { z } from "zod";
import { apiSuccess } from "@/lib/utils/api-response";
import {
  body,
  getTask,
  handle,
  managers,
  OperationError,
  read,
  uuid,
  type Context,
} from "@/app/api/tasks/_lib/http";
import { currentEvidence } from "@/app/api/tasks/_lib/workflow";
import type { TaskEvidence } from "@/types/database";

const decision = z
  .object({ verified: z.boolean(), review_notes: z.string().trim().max(2000).optional() })
  .strict();

export function PATCH(request: Request, context: Context) {
  return handle(managers, async (auth) => {
    const id = uuid.parse((await context.params).id);
    const input = decision.parse(await body(request));
    const db = auth.supabase;
    const item = read(
      await db.from("task_evidence").select("*").eq("id", id).maybeSingle<TaskEvidence>(),
    );
    const task = await getTask(auth, item.task_id);
    if (task.status !== "submitted" || !currentEvidence(task, [item]).length)
      throw new OperationError("CONFLICT", "This evidence is not awaiting review.");
    const result = await db
      .from("task_evidence")
      .update(input)
      .eq("id", id)
      .is("verified", null)
      .select("*")
      .maybeSingle();
    if (!result.error && !result.data)
      throw new OperationError("CONFLICT", "This evidence has already been reviewed.");
    return apiSuccess(read(result), "Evidence reviewed");
  });
}
