import { describe, expect, it } from "vitest";
import {
  ALL_ROLES,
  type Area,
  areaOf,
  canAccess,
  homeFor,
  isRole,
  skillOf,
} from "./roles";

/**
 * The whole permission model. It is pure on purpose: the Edge middleware, the
 * server actions and these tests all reach the same verdict from the same
 * code, so a rule cannot be right in one place and wrong in another.
 *
 * The decision that matters is decision 8 of the build: a teacher sees their
 * own section and nothing else.
 */

const AREAS: Area[] = ["admin", "writing-marking", "speaking-marking"];

describe("canAccess", () => {
  it("lets the super admin everywhere", () => {
    for (const area of AREAS) {
      expect(canAccess("SUPERADMIN", area), area).toBe(true);
    }
  });

  it("keeps the Writing teacher in Writing", () => {
    expect(canAccess("WRITING_TEACHER", "writing-marking")).toBe(true);
    expect(canAccess("WRITING_TEACHER", "speaking-marking")).toBe(false);
    expect(canAccess("WRITING_TEACHER", "admin")).toBe(false);
  });

  it("keeps the Speaking teacher in Speaking", () => {
    expect(canAccess("SPEAKING_TEACHER", "speaking-marking")).toBe(true);
    expect(canAccess("SPEAKING_TEACHER", "writing-marking")).toBe(false);
    expect(canAccess("SPEAKING_TEACHER", "admin")).toBe(false);
  });

  it("lets no teacher into the admin panel", () => {
    // The sittings list carries every candidate's name and Telegram handle,
    // which is exactly what teachers must not see.
    for (const role of ALL_ROLES.filter((r) => r !== "SUPERADMIN")) {
      expect(canAccess(role, "admin"), role).toBe(false);
    }
  });

  it("gives every role somewhere to be", () => {
    for (const role of ALL_ROLES) {
      expect(AREAS.some((area) => canAccess(role, area)), role).toBe(true);
    }
  });

  it("never lets a teacher reach both marking areas", () => {
    for (const role of ALL_ROLES.filter((r) => r !== "SUPERADMIN")) {
      const reachable = AREAS.filter((area) => canAccess(role, area));
      expect(reachable, role).toHaveLength(1);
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
    ]) {
      expect(areaOf(path), path).toBe("admin");
    }
  });

  it("puts each marking queue in its own area", () => {
    expect(areaOf("/admin/mark/writing")).toBe("writing-marking");
    expect(areaOf("/admin/mark/writing/abc123")).toBe("writing-marking");
    expect(areaOf("/api/admin/mark/writing/abc123/marks")).toBe("writing-marking");
    expect(areaOf("/admin/mark/speaking")).toBe("speaking-marking");
    expect(areaOf("/api/admin/mark/speaking/abc123/marks")).toBe("speaking-marking");
  });

  /**
   * The bug this exists to stop: a prefix match would hand
   * `/marking/writingsomething` to the Writing teacher.
   */
  it("matches whole segments, not prefixes", () => {
    expect(areaOf("/admin/mark/writingsomething")).toBe("admin");
    expect(areaOf("/admin/mark/speakingelse")).toBe("admin");
    expect(areaOf("/administrator")).toBeNull();
    expect(areaOf("/admins")).toBeNull();
  });

  it("falls back to the super admin for anything else under /admin", () => {
    // Unknown staff pages must belong to somebody, and the safest somebody is
    // the one role that is allowed to see everything anyway.
    expect(areaOf("/admin/mark")).toBe("admin");
    expect(areaOf("/admin/something-new")).toBe("admin");
  });

  it("leaves the public site alone", () => {
    for (const path of [
      "/",
      "/faq",
      "/test",
      "/test/multilevel/reading/paper-one",
      "/account",
      "/api/media/abcdefgh.png",
      "/admin/login",
    ]) {
      expect(areaOf(path), path).toBeNull();
    }
  });

  it("is not fooled by trailing slashes or doubled ones", () => {
    expect(areaOf("/admin/mark/writing/")).toBe("writing-marking");
    expect(areaOf("//admin//papers")).toBe("admin");
  });
});

describe("homeFor", () => {
  it("sends each role to its own work", () => {
    expect(homeFor("SUPERADMIN")).toBe("/admin");
    expect(homeFor("WRITING_TEACHER")).toBe("/admin/mark/writing");
    expect(homeFor("SPEAKING_TEACHER")).toBe("/admin/mark/speaking");
  });

  it("never sends a role to a path that redirects back to it", () => {
    // /admin is the owner's Today page, so it is where the owner belongs.
    // Anybody else landing there is redirected to homeFor(theirRole), and
    // a role whose home was /admin would bounce between the two until the
    // browser gave up — which looks exactly like the server being down.
    for (const role of ALL_ROLES) {
      if (role === "SUPERADMIN") continue;
      expect(homeFor(role), role).not.toBe("/admin");
    }
  });

  it("sends every role somewhere it is allowed to be", () => {
    for (const role of ALL_ROLES) {
      const area = areaOf(homeFor(role));
      expect(area, role).not.toBeNull();
      expect(canAccess(role, area as Area), role).toBe(true);
    }
  });
});

describe("skillOf", () => {
  it("names the section a teacher marks", () => {
    expect(skillOf("WRITING_TEACHER")).toBe("writing");
    expect(skillOf("SPEAKING_TEACHER")).toBe("speaking");
  });

  it("is null for the super admin, who marks nothing", () => {
    expect(skillOf("SUPERADMIN")).toBeNull();
  });
});

describe("isRole", () => {
  it("accepts exactly the three roles", () => {
    for (const role of ALL_ROLES) expect(isRole(role)).toBe(true);
    expect(ALL_ROLES).toHaveLength(3);
  });

  it("rejects anything else, including the old shared-password role", () => {
    for (const value of [
      "admin",
      "ADMIN",
      "superadmin",
      "TEACHER",
      "",
      null,
      undefined,
      0,
      {},
      ["SUPERADMIN"],
    ]) {
      expect(isRole(value), JSON.stringify(value)).toBe(false);
    }
  });
});
