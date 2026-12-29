import { z } from "zod";
import { requireRole } from "@/lib/supabase/auth";
import { apiSuccess } from "@/lib/utils/api-response";
import {
  ANALYST_ROLES,
  destinationSchema,
  getViewer,
  handle,
  parseQuery,
  referenceSchema,
  uuidSchema,
  validationError,
} from "@/lib/intelligence/http";
import { getLocalRecommendations } from "@/lib/demo/local-intelligence";
import { isLocalDemoMode } from "@/lib/demo/local-store";
import { getRecommendations } from "@/lib/intelligence/service";

const querySchema = z.object({
  destination: destinationSchema,
  zone: referenceSchema.optional(),
  place: uuidSchema.transform((id) => id.toLowerCase()).optional(),
  audience: z.enum(["tourist", "authority"]).default("tourist"),
  status: z.enum(["active", "accepted", "dismissed", "expired"]).default("active"),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export async function GET(request: Request) {
  return handle(async () => {
    const query = parseQuery(request, querySchema);
    if (!query.success) return validationError(query.error);

    if (isLocalDemoMode()) {
      const data = await getLocalRecommendations(query.data);
      return apiSuccess(data, "Recommendations loaded (local demo).", {
        meta: { source: "demo", total: data.recommendations.length },
      });
    }

    let db;
    if (query.data.audience === "authority") {
      const auth = await requireRole(ANALYST_ROLES);
      if (!auth.ok) return auth.response;
      db = auth.supabase;
    } else {
      db = (await getViewer()).db;
    }

    const data = await getRecommendations(db, query.data);
    return apiSuccess(data, "Recommendations loaded.", {
      meta: {
        source: data.recommendations.some((r) => r.is_demo) ? "demo" : "computed",
        total: data.recommendations.length,
      },
    });
  });
}
