import { z } from "zod";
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
  return handle(staff, (auth) =>
    list(auth, "incidents", filters.parse(Object.fromEntries(new URL(request.url).searchParams))),
  );
}
