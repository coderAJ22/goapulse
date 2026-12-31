import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/utils/api-response";
import { parseJsonBody } from "@/lib/utils/validation";
import { getLocalStore, isLocalDemoMode } from "@/lib/demo/local-store";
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

export async function PATCH(request: Request, context: Context) {
  if (isLocalDemoMode(request)) {
    const id = (await context.params).id;
    const store = getLocalStore();
    const item = store.taskEvidence.find((e) => e.id === id);
    if (!item) return apiError("NOT_FOUND", "Evidence not found.");
    const parsedDecision = await parseJsonBody(request, decision);
    if (!parsedDecision.ok) return parsedDecision.response;
    const input = parsedDecision.data;
    item.verified = input.verified;
    item.review_notes = input.review_notes ?? null;
    return apiSuccess(item, "Evidence reviewed (local demo)", {
      meta: { source: "demo" },
    });
  }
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
