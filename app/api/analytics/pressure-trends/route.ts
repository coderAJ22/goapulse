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
import { getPressureTrends } from "@/lib/intelligence/service";

const querySchema = z.object({
  destination: destinationSchema,
  zone: referenceSchema.optional(),
  hours: z.coerce.number().int().min(1).max(168).default(24),
  interval: z.coerce.number().int().min(15).max(1440).default(60),
});

export async function GET(request: Request) {
  return handle(async () => {
    const auth = await requireRole(ANALYST_ROLES);
    if (!auth.ok) return auth.response;
    const query = parseQuery(request, querySchema);
    if (!query.success) return validationError(query.error);
    const { interval, ...options } = query.data;
    const data = await getPressureTrends(auth.supabase, { ...options, intervalMinutes: interval });
    return apiSuccess(data, "Pressure trends loaded.", {
      meta: { source: data.is_demo ? "demo" : "computed" },
    });
  });
}
