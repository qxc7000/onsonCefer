import { describe, expect, it } from "vitest";
import { ALL_ROLES, type Area, areaOf, canAccess, homeFor, isRole } from "./roles";

/**
 * The whole password-permission model. It is pure on purpose: the Edge
 * middleware, the server actions and these tests all reach the same verdict
 * from the same code, so a rule cannot be right in one place and wrong in
 * another.
 *
 * There is one password account, the owner's. Teachers sign in with
 * Telegram and are gated by `TeacherRole` in `src/lib/teach/roles.ts`,
 * which the Edge runtime cannot check because it cannot reach the
 * database — so none of that is decided here.
 */

const AREAS: Area[] = ["admin"];

describe("canAccess", () => {
  it("lets the owner into the panel", () => {
    for (const area of AREAS) {
      expect(canAccess("SUPERADMIN", area), area).toBe(true);
    }
  });

  it("gives every role somewhere to be", () => {
    for (const role of ALL_ROLES) {
      expect(
        AREAS.some((area) => canAccess(role, area)),
        role,
      ).toBe(true);
    }
  });
});

describe("areaOf", () => {
  it("puts the admin panel and its API in the admin area", () => {
    for (const path of [
      "/admin",
      "/admin/",
      "/admin/papers",
      "/admin/papers/abc123/as-candidate",
      "/api/admin/media",
      "/admin/something-new",
    ]) {
      expect(areaOf(path), path).toBe("admin");
    }
  });

  /**
   * The bug this exists to stop: a prefix match would hand `/administrator`
   * to the panel's gate, or worse, let `/adminish` past it.
   */
  it("matches whole segments, not prefixes", () => {
    expect(areaOf("/administrator")).toBeNull();
    expect(areaOf("/admins")).toBeNull();
  });

  it("leaves the public site alone — including the teachers' pages", () => {
    for (const path of [
      "/",
      "/faq",
      "/staff",
      "/tests",
      "/tests/abc123",
      "/profile",
      "/api/media/abcdefgh.png",
      "/admin/login",
      // /teach is a student session plus a TeacherRole row, checked in the
      // pages themselves. The middleware must not try to own it.
      "/teach",
      "/teach/review",
      "/teach/mark/writing",
    ]) {
      expect(areaOf(path), path).toBeNull();
    }
  });

  it("is not fooled by trailing slashes or doubled ones", () => {
    expect(areaOf("/admin/papers/")).toBe("admin");
    expect(areaOf("//admin//papers")).toBe("admin");
  });
});

describe("homeFor", () => {
  it("sends the owner to Today", () => {
    expect(homeFor("SUPERADMIN")).toBe("/admin");
  });

  it("sends every role somewhere it is allowed to be", () => {
    for (const role of ALL_ROLES) {
      const area = areaOf(homeFor(role));
      expect(area, role).not.toBeNull();
      expect(canAccess(role, area as Area), role).toBe(true);
    }
  });
});

describe("isRole", () => {
  it("accepts exactly the one role", () => {
    for (const role of ALL_ROLES) expect(isRole(role)).toBe(true);
    expect(ALL_ROLES).toHaveLength(1);
  });

  it("refuses the two retired teacher roles", () => {
    // Their rows are still in the database and in the audit log, which is
    // the point of keeping them. A cookie carrying one must still be read
    // as nobody: that is what stops an old staff session marking again.
    expect(isRole("WRITING_TEACHER")).toBe(false);
    expect(isRole("SPEAKING_TEACHER")).toBe(false);
  });

  it("rejects anything else, including the old shared-password role", () => {
    for (const value of ["admin", "ADMIN", "superadmin", "TEACHER", "", null, undefined, 0, {}, ["SUPERADMIN"]]) {
      expect(isRole(value), JSON.stringify(value)).toBe(false);
    }
  });
});
