import { z } from "zod";
import { requireAuth } from "@/lib/supabase/auth";
import { apiError, apiSuccess } from "@/lib/utils/api-response";
import { ANALYST_ROLES, handle, uuidSchema, validationError } from "@/lib/intelligence/http";
import { classifyIncident } from "@/lib/intelligence/incident-classifier";
import { assessIncident, saveClassification } from "@/lib/intelligence/service";

/** Draft text from any signed-in user. Nothing is stored. */
const textSchema = z
  .object({
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().min(3).max(4000),
  })
  .strict();

/** A stored incident. Adds duplicates and priority, so authority and admin only. */
const incidentSchema = z
  .object({ incident_id: uuidSchema, persist: z.boolean().default(false) })
  .strict();

export async function POST(request: Request) {
  return handle(async () => {
    const auth = await requireAuth();
    if (!auth.ok) return auth.response;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return apiError("BAD_REQUEST", "The request body is not valid JSON.");
    }

    if (typeof body === "object" && body !== null && "incident_id" in body) {
      const parsed = incidentSchema.safeParse(body);
      if (!parsed.success) return validationError(parsed.error);
      if (!ANALYST_ROLES.includes(auth.role)) {
        return apiError("FORBIDDEN", "Only authority staff can assess stored incidents.");
      }
      const assessment = await assessIncident(auth.supabase, { incidentId: parsed.data.incident_id });
      if (parsed.data.persist) {
        await saveClassification(auth.supabase, assessment.incident_id, assessment.classification);
      }
      return apiSuccess(
        { ...assessment, persisted: parsed.data.persist },
        "Incident assessed. These are suggestions for staff review.",
        {
          meta: {
            source: assessment.is_demo ? "demo" : "computed",
            confidence: assessment.classification.confidence,
          },
        }
      );
    }

    const parsed = textSchema.safeParse(body);
    if (!parsed.success) return validationError(parsed.error);
    const classification = classifyIncident(parsed.data);
    return apiSuccess({ classification, persisted: false }, "Incident text classified.", {
      meta: { source: "computed", confidence: classification.confidence },
    });
  });
}
