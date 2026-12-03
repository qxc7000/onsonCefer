import { type NextRequest, NextResponse } from "next/server";
import { isValidSessionToken, sessionCookie } from "@/lib/admin/session";

/**
 * Keeps the admin panel shut. Runs before the page, so an unauthenticated
 * request never reaches a page that could read or change content.
 */
export async function middleware(request: NextRequest) {
  const token = request.cookies.get(sessionCookie.name)?.value;
  if (await isValidSessionToken(token)) return NextResponse.next();

  // The upload endpoint is called by script, not navigated to, so bouncing it
  // to a login page would hand the uploader an HTML page to choke on.
  if (request.nextUrl.pathname.startsWith("/api/admin/")) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const login = new URL("/admin/login", request.url);
  // Come back to where they were trying to go, once signed in.
  login.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(login);
}

export const config = {
  // Everything under /admin except the login page itself, plus the admin-only
  // API routes — which are not under /admin and would otherwise be wide open.
  matcher: ["/admin", "/admin/((?!login).*)", "/api/admin/:path*"],
};
