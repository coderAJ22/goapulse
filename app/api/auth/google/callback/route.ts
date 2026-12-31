import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isLocalDemoMode } from "@/lib/demo/local-store";
import {
  createLocalOAuthSession,
  LOCAL_SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/demo/local-auth";
import { safeRedirectPath } from "@/lib/utils/validation-schemas";

const OAUTH_STATE_COOKIE = "pp_oauth_state";
const OAUTH_NEXT_COOKIE = "pp_oauth_next";

function statesMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  if (!isLocalDemoMode(request) || !clientId || !clientSecret) {
    return NextResponse.redirect(`${origin}/login?error=google_unconfigured`);
  }

  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const cookieStore = await cookies();
  const savedState = cookieStore.get(OAUTH_STATE_COOKIE)?.value;
  const savedNext = safeRedirectPath(
    cookieStore.get(OAUTH_NEXT_COOKIE)?.value,
    "/explore"
  );

  if (!code || !state || !savedState || !statesMatch(state, savedState)) {
    return NextResponse.redirect(`${origin}/login?error=google_auth_failed`);
  }

  try {
    const baseUrl = (process.env.NEXT_PUBLIC_APP_URL?.trim() || origin).replace(/\/+$/, "");
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${baseUrl}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(`${origin}/login?error=google_auth_failed`);
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return NextResponse.redirect(`${origin}/login?error=google_auth_failed`);
    }

    const userRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });

    if (!userRes.ok) {
      return NextResponse.redirect(`${origin}/login?error=google_auth_failed`);
    }

    const userJson = (await userRes.json()) as {
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    if (!userJson.email || userJson.email_verified !== true) {
      return NextResponse.redirect(`${origin}/login?error=google_email_unverified`);
    }

    const session = await createLocalOAuthSession({
      email: userJson.email,
      fullName: userJson.name,
      avatarUrl: userJson.picture,
    });

    if (!session.ok) {
      const response = NextResponse.redirect(`${origin}/login?error=google_staff_blocked`);
      response.cookies.delete(OAUTH_STATE_COOKIE);
      response.cookies.delete(OAUTH_NEXT_COOKIE);
      return response;
    }

    const staffPrefix = /^\/(admin|command|field|intelligence)(\/|$)/;
    const destination = staffPrefix.test(savedNext) ? "/explore" : savedNext;

    const response = NextResponse.redirect(`${origin}${destination}`);
    response.cookies.set(LOCAL_SESSION_COOKIE, session.token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    response.cookies.delete(OAUTH_STATE_COOKIE);
    response.cookies.delete(OAUTH_NEXT_COOKIE);
    return response;
  } catch {
    return NextResponse.redirect(`${origin}/login?error=google_auth_failed`);
  }
}

