import { apiError, apiSuccess } from "@/lib/utils/api-response";
import { requireAuth } from "@/lib/supabase/auth";
import { isLocalDemoMode } from "@/lib/demo/local-store";
import { getLocalSessionProfile } from "@/lib/demo/local-auth";

export async function GET(request: Request) {
  if (isLocalDemoMode(request)) {
    const profile = await getLocalSessionProfile(request);
    if (!profile) {
      return apiError("UNAUTHORIZED", "Authentication required.");
    }
    return apiSuccess(
      {
        user: { id: profile.id, email: profile.email },
        profile,
        role: profile.role,
      },
      "Authenticated local demo user loaded",
      { meta: { source: "demo", confidence: "low" } }
    );
  }

  const auth = await requireAuth();
  if (!auth.ok) {
    return auth.response;
  }

  return apiSuccess(
    {
      user: {
        id: auth.user.id,
        email: auth.user.email ?? null,
      },
      profile: auth.profile,
      role: auth.role,
    },
    "Authenticated user loaded",
    {
      meta: { source: "computed", confidence: "high" },
    }
  );
}
