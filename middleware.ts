import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/db/session-cookie";

/**
 * Sends signed-out visitors from staff pages to the login page. This only looks
 * for a session cookie; the pages and APIs check the session and role themselves.
 */
export function middleware(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  loginUrl.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = { matcher: ["/command/:path*", "/field/:path*"] };
