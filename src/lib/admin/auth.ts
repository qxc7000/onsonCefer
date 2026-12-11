import { cookies } from "next/headers";
import { prisma } from "@/lib/db/client";
import { type Area, type Role, canAccess } from "./roles";
import { type Session, readSessionToken, sessionCookie } from "./session";

/**
 * The server-side gate. The middleware checks the cookie before a page
 * renders, but it runs in the Edge runtime and cannot ask the database
 * anything — so it cannot know that an account was deactivated two minutes
 * ago, or that a teacher was replaced.
 *
 * Every route handler and every server action therefore calls one of these
 * before it reads or changes a thing. The rule is that no permission is ever
 * decided from the cookie alone.
 */

export type Staff = {
  id: string;
  name: string;
  login: string;
  role: Role;
};

/** Thrown rather than returned, so a route that forgets to check fails shut. */
export class NotAllowed extends Error {
  readonly status: 401 | 403;
  constructor(status: 401 | 403, message: string) {
    super(message);
    this.name = "NotAllowed";
    this.status = status;
  }
}

/** The session the cookie carries, before the database has confirmed it. */
export async function currentSession(): Promise<Session | null> {
  const store = await cookies();
  return readSessionToken(store.get(sessionCookie.name)?.value);
}

/**
 * The signed-in member of staff, confirmed against the database, or null.
 * Returns null — rather than throwing — where the account has been
 * deactivated or deleted, or where its role has changed since the cookie was
 * issued, because all three mean the same thing to a caller: not signed in.
 */
export async function currentStaff(): Promise<Staff | null> {
  const session = await currentSession();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, login: true, role: true, active: true },
  });
  if (!user || !user.active) return null;

  // The cookie carries the role it was issued with. If the account's role has
  // changed since, the cookie is stale and must not grant the old one.
  if (user.role !== session.role) return null;

  return { id: user.id, name: user.name, login: user.login, role: user.role };
}

/**
 * The signed-in member of staff, insisting they exist and may be in `area`.
 * Throws NotAllowed otherwise: 401 when nobody is signed in, 403 when someone
 * is but this is not theirs.
 */
export async function requireStaff(area: Area): Promise<Staff> {
  const staff = await currentStaff();
  if (!staff) throw new NotAllowed(401, "Not signed in.");
  if (!canAccess(staff.role, area)) {
    throw new NotAllowed(403, "This is not your section.");
  }
  return staff;
}

/** The super admin, insisting it is them. */
export async function requireSuperAdmin(): Promise<Staff> {
  return requireStaff("admin");
}
