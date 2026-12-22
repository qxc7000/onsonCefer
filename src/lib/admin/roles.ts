/**
 * Who may be where. Pure, with no imports at all, so the Edge middleware, the
 * server actions and the tests all reach the same verdict from the same code.
 *
 * The middleware is the first gate, not the only one. It can check a signed
 * cookie but it cannot ask the database whether the account is still active,
 * so every route and action checks again on the server — see `requireStaff`.
 *
 * **There is one password account: the owner's.** There used to be two more
 * roles, WRITING_TEACHER and SPEAKING_TEACHER, with their own logins and
 * their own screens, beside a second kind of teacher who signs in with
 * Telegram — two systems for one job, and nothing said which was the real
 * one. Teachers are Telegram users with a `TeacherRole` row now
 * (`src/lib/teach/roles.ts`), and they work in `/teach`.
 *
 * The two values stay in the Prisma enum because the rows that carry them
 * are still in the database and in the audit log, where they are the record
 * of who marked what. They are deactivated, and `isRole` refuses them, so
 * no cookie and no password can ever become one again.
 */

export type Role = "SUPERADMIN";

export const ALL_ROLES: Role[] = ["SUPERADMIN"];

export function isRole(value: unknown): value is Role {
  return value === "SUPERADMIN";
}

/** The parts of the site a signed-in member of staff can be in. */
export type Area = "admin";

export function canAccess(role: Role, area: Area): boolean {
  return role === "SUPERADMIN" && area === "admin";
}

/** Where the owner lands after signing in. */
export function homeFor(_role: Role): string {
  return "/admin";
}

/**
 * Which area a path belongs to, or null where it is not behind a staff
 * login at all. Matched on whole segments, so `/adminish` is not mistaken
 * for the panel.
 *
 * `/teach` is not here: a teacher's session is the student cookie, which
 * the Edge middleware cannot check against the database, so those pages
 * are gated where the database is — in the pages themselves.
 */
export function areaOf(pathname: string): Area | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  const segments = path.split("/").filter((s) => s !== "");

  // The API mirrors the pages, so both are decided by one table.
  const start = segments[0] === "api" ? 1 : 0;
  const head = segments[start];
  const next = segments[start + 1];

  if (head !== "admin") return null;

  // The sign-in page is the one thing under /admin that is not behind a
  // login. Saying so here, rather than only in the middleware's matcher,
  // keeps any future caller of areaOf from locking people out of it.
  if (next === "login") return null;

  return "admin";
}
