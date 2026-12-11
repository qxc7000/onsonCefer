import { describe, expect, it } from "vitest";
import { showsSidebar } from "./chrome";

describe("showsSidebar", () => {
  it("is on for the super admin's three areas", () => {
    for (const path of [
      "/admin",
      "/admin/sittings",
      "/admin/papers",
      "/admin/teachers",
      "/admin/papers/abc123",
      "/admin/papers/abc123/as-candidate",
    ]) {
      expect(showsSidebar(path), path).toBe(true);
    }
  });

  it("is off on the sign-in page, where there is nothing to navigate", () => {
    expect(showsSidebar("/admin/login")).toBe(false);
    expect(showsSidebar("/admin/login/")).toBe(false);
  });

  it("is off in the import flow, which wants the whole window", () => {
    expect(showsSidebar("/admin/papers/import")).toBe(false);
    expect(showsSidebar("/admin/papers/import/job_123")).toBe(false);
  });

  /** The bug a prefix match would cause: a paper swallowed by the importer. */
  it("matches whole segments, so a paper named like the importer is safe", () => {
    expect(showsSidebar("/admin/papers/important")).toBe(true);
    expect(showsSidebar("/admin/papers/importer")).toBe(true);
    expect(showsSidebar("/admin/logins")).toBe(true);
  });
});
