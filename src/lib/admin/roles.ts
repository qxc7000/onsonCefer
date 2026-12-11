/**
 * Who may be where. Pure, with no imports at all, so the Edge middleware, the
 * server actions and the tests all reach the same verdict from the same code.
 *
 * The middleware is the first gate, not the only one. It can check a signed
 * cookie but it cannot ask the database whether the account is still active,
 * so every route and action checks again on the server — see `requireUser`.
 */

export type Role = "SUPERADMIN" | "WRITING_TEACHER" | "SPEAKING_TEACHER";

export const ALL_ROLES: Role[] = [
  "SUPERADMIN",
  "WRITING_TEACHER",
  "SPEAKING_TEACHER",
];

export function isRole(value: unknown): value is Role {
  return (
    value === "SUPERADMIN" ||
    value === "WRITING_TEACHER" ||
    value === "SPEAKING_TEACHER"
  );
}

/** The parts of the site a signed-in member of staff can be in. */
export type Area = "admin" | "writing-marking" | "speaking-marking";

/**
 * The whole permission model, written out rather than computed. A teacher
 * sees their own section and nothing else — not the other section's queue,
 * not the sittings list, not the papers.
 */
const ALLOWED: Record<Role, Area[]> = {
  SUPERADMIN: ["admin", "writing-marking", "speaking-marking"],
  WRITING_TEACHER: ["writing-marking"],
  SPEAKING_TEACHER: ["speaking-marking"],
};

export function canAccess(role: Role, area: Area): boolean {
  return ALLOWED[role].includes(area);
}

/** Where a role should land after signing in. */
export function homeFor(role: Role): string {
  switch (role) {
    case "SUPERADMIN":
      // Not "/admin": that path is a door that redirects here, and pointing
      // it back at itself is an infinite redirect.
      return "/admin/sittings";
    case "WRITING_TEACHER":
      return "/admin/mark/writing";
    case "SPEAKING_TEACHER":
      return "/admin/mark/speaking";
  }
}

/** The section a teacher marks, or null for the super admin. */
export function skillOf(role: Role): "writing" | "speaking" | null {
  if (role === "WRITING_TEACHER") return "writing";
  if (role === "SPEAKING_TEACHER") return "speaking";
  return null;
}

/**
 * Which area a path belongs to, or null where it is not behind a login at
 * all. Matched on whole segments, so `/marking/writingsomething` is not
 * mistaken for the Writing queue.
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

  // The two marking queues live under /admin/mark/<section>; everything
  // else under /admin is the super admin's.
  if (next === "mark") {
    const which = segments[start + 2];
    if (which === "writing") return "writing-marking";
    if (which === "speaking") return "speaking-marking";
    // /admin/mark on its own belongs to nobody in particular, so it goes
    // to the one role allowed to see everything anyway.
    return "admin";
  }
  return "admin";
}
