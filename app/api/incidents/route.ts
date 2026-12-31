import { z } from "zod";
import { apiSuccess } from "@/lib/utils/api-response";
import { getLocalStore, isLocalDemoMode } from "@/lib/demo/local-store";
import { handle, list, listFilters, staff } from "@/app/api/tasks/_lib/http";
import { categories, incidentStatuses, severities } from "@/app/api/tasks/_lib/workflow";

const filters = listFilters
  .extend({
    status: z.enum(incidentStatuses).optional(),
    category: z.enum(categories).optional(),
    severity: z.enum(severities).optional(),
  })
  .strict();

export function GET(request: Request) {
  if (isLocalDemoMode(request)) {
    const params = Object.fromEntries(new URL(request.url).searchParams);
    const store = getLocalStore();
    const filtered = store.incidents.filter((inc) => {
      if (params.destination && inc.destination_id !== params.destination) return false;
      if (params.zone && inc.zone_id !== params.zone) return false;
      if (params.status && inc.status !== params.status) return false;
      if (params.category && inc.category !== params.category) return false;
      if (params.severity && inc.severity !== params.severity) return false;
      return true;
    });
    return apiSuccess(filtered, "Local demo incidents loaded", {
      meta: { total: filtered.length, page: 1, pageSize: 100, source: "demo" },
    });
  }
  return handle(staff, (auth) =>
    list(auth, "incidents", filters.parse(Object.fromEntries(new URL(request.url).searchParams))),
  );
}
