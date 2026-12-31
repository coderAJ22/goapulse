import { apiError, apiSuccess } from "@/lib/utils/api-response";
import { requireAuth } from "@/lib/supabase/auth";
import { isLocalDemoMode } from "@/lib/demo/local-store";
import { getLocalSessionProfile } from "@/lib/demo/local-auth";
import {
  mapDatabaseError,
  parseJsonBody,
  profileUpdateSchema,
} from "@/lib/utils/validation";
import type { Profile } from "@/types/database";

export async function PATCH(request: Request) {
  if (isLocalDemoMode(request)) {
    const profile = await getLocalSessionProfile(request);
    if (!profile) {
      return apiError("UNAUTHORIZED", "Authentication required.");
    }
    const body = await parseJsonBody(request, profileUpdateSchema);
    if (!body.ok) {
      return body.response;
    }
    if (body.data.full_name !== undefined) profile.full_name = body.data.full_name;
    if (body.data.phone !== undefined) profile.phone = body.data.phone;
    if (body.data.avatar_url !== undefined) profile.avatar_url = body.data.avatar_url;
    profile.updated_at = new Date().toISOString();
    return apiSuccess(
      { profile, role: profile.role },
      "Profile updated",
      { meta: { source: "demo", confidence: "low" } }
    );
  }

  const auth = await requireAuth();
  if (!auth.ok) {
    return auth.response;
  }

  const body = await parseJsonBody(request, profileUpdateSchema);
  if (!body.ok) {
    return body.response;
  }

  const updatePayload: Partial<Pick<Profile, "full_name" | "phone" | "avatar_url">> = {};
  if (body.data.full_name !== undefined) {
    updatePayload.full_name = body.data.full_name;
  }
  if (body.data.phone !== undefined) {
    updatePayload.phone = body.data.phone;
  }
  if (body.data.avatar_url !== undefined) {
    updatePayload.avatar_url = body.data.avatar_url;
  }

  if (Object.keys(updatePayload).length === 0) {
    return apiSuccess(
      { profile: auth.profile, role: auth.role },
      "No profile changes submitted"
    );
  }

  const { data: profile, error } = await auth.supabase
    .from("profiles")
    .update(updatePayload)
    .eq("id", auth.user.id)
    .select("*")
    .single<Profile>();

  if (error) {
    return mapDatabaseError(error, "Unable to update profile.");
  }

  return apiSuccess(
    { profile, role: profile.role },
    "Profile updated",
    { meta: { source: "live", confidence: "high" } }
  );
}

