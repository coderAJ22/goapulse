import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { isLocalDemoMode } from "@/lib/demo/local-store";
import { safeRedirectPath } from "@/lib/utils/validation-schemas";

const OAUTH_STATE_COOKIE = "pp_oauth_state";
const OAUTH_NEXT_COOKIE = "pp_oauth_next";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  if (!isLocalDemoMode(request) || !clientId || !clientSecret) {
    return NextResponse.redirect(`${origin}/login?error=google_unconfigured`);
  }

  const nextPath = safeRedirectPath(searchParams.get("next"), "/explore");
  const state = randomBytes(24).toString("hex");
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL?.trim() || origin).replace(/\/+$/, "");
  const redirectUri = `${baseUrl}/api/auth/google/callback`;

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("prompt", "select_account");

  const response = NextResponse.redirect(authUrl);
  const cookieOpts = {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
  };
  response.cookies.set(OAUTH_STATE_COOKIE, state, cookieOpts);
  response.cookies.set(OAUTH_NEXT_COOKIE, nextPath, cookieOpts);
  return response;
}

