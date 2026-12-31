import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/utils/api-response";
import { parseJsonBody } from "@/lib/utils/validation";
import { isLocalDemoMode } from "@/lib/demo/local-store";
import {
  checkLocalAuthRateLimit,
  LOCAL_SESSION_COOKIE,
  registerLocalAccount,
  SESSION_MAX_AGE_SECONDS,
  signInLocalAccount,
} from "@/lib/demo/local-auth";

const localAuthSchema = z.object({
  mode: z.enum(["signin", "signup"]),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  full_name: z.string().trim().max(120).optional(),
});

export async function POST(request: Request) {
  if (!isLocalDemoMode(request)) {
    return apiError(
      "NOT_FOUND",
      "Local demo authentication is disabled outside local development."
    );
  }

  const parsed = await parseJsonBody(request, localAuthSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { mode, email, password, full_name } = parsed.data;
  const rateKey = `${request.headers.get("x-forwarded-for") ?? "local"}:${email.toLowerCase()}`;
  if (!checkLocalAuthRateLimit(rateKey)) {
    return apiError(
      "RATE_LIMITED",
      "Too many authentication attempts. Please wait a minute and try again."
    );
  }

  if (mode === "signup") {
    const result = await registerLocalAccount({ email, password, fullName: full_name });
    if (!result.ok) {
      return apiError("CONFLICT", result.message);
    }

    return apiSuccess(
      {
        user: { id: result.profile.id, email: result.profile.email },
        profile: result.profile,
        role: result.profile.role,
      },
      "Account created. Please sign in to continue.",
      { meta: { source: "demo", confidence: "low" } }
    );
  }

  const result = await signInLocalAccount({ email, password });
  if (!result.ok) {
    return apiError("UNAUTHORIZED", result.message);
  }

  const response = apiSuccess(
    {
      user: { id: result.profile.id, email: result.profile.email },
      profile: result.profile,
      role: result.profile.role,
    },
    "Signed in to local demo",
    { meta: { source: "demo", confidence: "low" } }
  );

  response.cookies.set(LOCAL_SESSION_COOKIE, result.token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  return response;
}

