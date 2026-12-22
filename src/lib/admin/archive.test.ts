import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LIVE_FLAGS, archiveWrite, refuseArchived } from "./archive";

/**
 * An archived paper is out of use, everywhere.
 *
 * The rule exists because the four flags are what put a paper in front
 * of a person: published is "a student can sit it", inUse is "the
 * centre is serving it", freeSample is "anyone can sit it without
 * paying" and forReview is "it is in the teachers' list". An archived
 * paper with any of them set is a paper that is hidden from the owner
 * and visible to everybody else.
 */
describe("archiveWrite", () => {
  it("clears every live flag when archiving", () => {
    const write = archiveWrite(true);
    expect(write.archived).toBe(true);
    for (const flag of LIVE_FLAGS) expect(write[flag], flag).toBe(false);
  });

  it("restores nothing when unarchiving", () => {
    // The owner publishes again on purpose. Putting a paper back in
    // front of candidates must never be a side effect of tidying up.
    expect(archiveWrite(false)).toEqual({ archived: false });
  });

  it("names every flag that can make a paper live", () => {
    // If a fifth flag is ever added, this is the line that fails.
    expect([...LIVE_FLAGS].sort()).toEqual(["forReview", "freeSample", "inUse", "published"]);
  });
});

describe("refuseArchived", () => {
  it("refuses, and says how to proceed", () => {
    expect(refuseArchived({ archived: true }, "published")).toBe(
      "This paper is archived, so it cannot be published. Unarchive it first.",
    );
  });

  it("allows a paper that is not archived", () => {
    expect(refuseArchived({ archived: false }, "published")).toBeNull();
  });
});

/**
 * The other half of the rule: the queries a student's pages run.
 *
 * Archiving clears the live flags, so an archived paper is already out
 * of every "published" query — but these say so out loud, because the
 * day somebody archives a row straight in the database is the day that
 * reasoning stops holding.
 */
describe("what a student's pages ask the database for", () => {
  it.each([
    ["the catalogue", "src/lib/booking/catalog.ts"],
    ["the free sample", "src/lib/booking/sample.ts"],
    ["the teachers' review list", "src/lib/teach/review.ts"],
  ])("%s leaves archived papers out", (_name, file) => {
    const source = readFileSync(path.join(process.cwd(), file), "utf8");
    const queries = source.match(/where: \{[^}]*\}/g) ?? [];
    expect(queries.length).toBeGreaterThan(0);
    for (const query of queries) {
      // Only the queries that look for papers; the rest ask about
      // bookings and reviews.
      if (!/published|freeSample|forReview/.test(query)) continue;
      expect(query, `${file}: ${query}`).toContain("archived: false");
    }
  });
});
