import { apiSuccess } from "@/lib/utils/api-response";
import { requireAuth } from "@/lib/supabase/auth";

export async function GET() {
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
