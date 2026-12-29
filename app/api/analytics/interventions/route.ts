import { z } from "zod";
import { requireRole } from "@/lib/supabase/auth";
import { apiSuccess } from "@/lib/utils/api-response";
import {
  ANALYST_ROLES,
  destinationSchema,
  handle,
  parseQuery,
  referenceSchema,
  validationError,
} from "@/lib/intelligence/http";
import { getLocalInterventions } from "@/lib/demo/local-intelligence";
import { isLocalDemoMode } from "@/lib/demo/local-store";
import { getInterventionOutcomes } from "@/lib/intelligence/service";

const querySchema = z.object({
  destination: destinationSchema,
  zone: referenceSchema.optional(),
  days: z.coerce.number().int().min(1).max(30).default(7),
});

export async function GET(request: Request) {
  return handle(async () => {
    const query = parseQuery(request, querySchema);
    if (!query.success) return validationError(query.error);
    if (isLocalDemoMode()) {
      const data = await getLocalInterventions(query.data);
      return apiSuccess(data, "Intervention outcomes loaded (local demo).", {
        meta: { source: "demo" },
      });
    }
    const auth = await requireRole(ANALYST_ROLES);
    if (!auth.ok) return auth.response;
    const data = await getInterventionOutcomes(auth.supabase, query.data);
    return apiSuccess(data, "Intervention outcomes loaded.", {
      meta: { source: data.outcomes.some((o) => o.is_demo) ? "demo" : "computed" },
    });
  });
}
