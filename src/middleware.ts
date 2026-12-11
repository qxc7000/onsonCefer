import { type NextRequest, NextResponse } from "next/server";
import { areaOf, canAccess } from "@/lib/admin/roles";
import { readSessionToken, sessionCookie } from "@/lib/admin/session";

/**
 * The first gate. Runs before the page, so an unauthenticated request never
 * reaches one that could read or change content, and a teacher never reaches
 * the other teacher's queue.
 *
 * It is not the last gate. This runs in the Edge runtime and cannot reach the
 * database, so it cannot know an account was deactivated after the cookie was
 * issued. Every route handler and server action checks again — see
 * `requireStaff` in lib/admin/auth.ts.
 */
export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const area = areaOf(path);
  if (!area) return NextResponse.next();

  // Scripts call the API; bouncing them to a login page would hand the
  // uploader an HTML page to choke on.
  const isApi = path.startsWith("/api/");

  const session = await readSessionToken(
    request.cookies.get(sessionCookie.name)?.value,
  );

  if (!session) {
    if (isApi) {
      return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }
    const login = new URL("/admin/login", request.url);
    // Come back to where they were trying to go, once signed in — if the
    // person who signs in is allowed there.
    login.searchParams.set("next", path);
    return NextResponse.redirect(login);
  }

  if (!canAccess(session.role, area)) {
    if (isApi) {
      return NextResponse.json(
        { error: "This is not your section." },
        { status: 403 },
      );
    }
    return NextResponse.redirect(new URL("/forbidden", request.url));
  }

  return NextResponse.next();
}

export const config = {
  // Everything behind a staff login: the admin panel except its own login
  // page, the two marking areas, and the API routes that mirror them.
  matcher: [
    "/admin",
    "/admin/((?!login).*)",
    "/marking/:path*",
    "/api/admin/:path*",
    "/api/marking/:path*",
  ],
};
