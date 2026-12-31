import { adminAccess, snapshot, updateRecord } from "@/lib/administration/server";
import { editSchema } from "@/lib/administration/validation";
import { apiError, apiSuccess } from "@/lib/utils/api-response";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const access = await adminAccess(request);
  if (!access.ok) return access.response;
  try {
    const response = apiSuccess(await snapshot(access.session), "Administration data loaded", {
      meta: { source: access.session ? "computed" : "demo" },
    });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch {
    return apiError("SERVICE_UNAVAILABLE", "Unable to load the administration workspace.");
  }
}
export async function PATCH(request: Request) {
  const access = await adminAccess(request);
  if (!access.ok) return access.response;
  if (
    !request.headers.get("content-type")?.startsWith("application/json") ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return apiError("BAD_REQUEST", "A same-site JSON request is required.");
  const input = editSchema.safeParse(await request.json().catch(() => null));
  if (!input.success)
    return apiError("VALIDATION_ERROR", "Check the selected record and field values.");
  try {
    return await updateRecord(access.session, input.data);
  } catch {
    return apiError("INTERNAL_ERROR", "The change could not be saved.");
  }
}
