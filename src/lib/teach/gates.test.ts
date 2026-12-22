import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Every page and action under /teach asks who is there.
 *
 * A teacher's session is the ordinary student cookie plus a `TeacherRole`
 * row. The Edge middleware cannot check that — it cannot reach the
 * database — so nothing is gated for these pages except the check each
 * one makes itself. A new page added without one would be a student's
 * route into somebody else's scripts, and would look like every other
 * page in review.
 *
 * This reads the files rather than calling them, because the alternative
 * is a running database and a signed-in browser for a rule that is
 * really "did the author remember".
 */

const TEACH = path.join(process.cwd(), "src/app/teach");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

/** Pages and server actions. Layouts are gates too, but never the only one. */
const files = walk(TEACH).filter((f) => /\.(tsx|ts)$/.test(f) && !f.endsWith(".test.ts"));

describe("/teach is gated file by file", () => {
  it("has pages to check", () => {
    expect(files.length).toBeGreaterThan(4);
  });

  it.each(files.map((f) => [path.relative(process.cwd(), f), f]))("%s asks who is there", (_name, file) => {
    const source = readFileSync(file, "utf8");
    const asks =
      source.includes("currentRole(") ||
      source.includes("currentStaff(") ||
      // paperForReview makes both checks itself and returns null to a
      // visitor; a page that leans on it is gated by it.
      source.includes("paperForReview(") ||
      source.includes("mayMark(");
    expect(asks, `${path.basename(file)} must check currentRole, currentStaff or mayMark`).toBe(true);
  });

  it("never trusts the layout alone", () => {
    // Next renders a page's data fetching alongside its layout, so a page
    // that only had the layout's check would read a queue before anybody
    // had said the visitor could see it.
    const pages = files.filter((f) => f.endsWith("page.tsx"));
    expect(pages.length).toBeGreaterThan(2);
    for (const page of pages) {
      const source = readFileSync(page, "utf8");
      expect(
        source.includes("currentRole(") || source.includes("currentStaff(") || source.includes("paperForReview("),
        path.relative(process.cwd(), page),
      ).toBe(true);
    }
  });
});

describe("the password teacher is gone", () => {
  it.each([
    "src/app/admin/teachers/staff",
    "src/app/admin/(panel)/teachers/staff",
    "src/app/admin/mark",
  ])("%s does not exist", (dir) => {
    expect(existsSync(path.join(process.cwd(), dir))).toBe(false);
  });

  it("nothing links to the staff teachers screen any more", () => {
    const src = walk(path.join(process.cwd(), "src")).filter(
      (f) => /\.(tsx|ts)$/.test(f) && !f.includes("generated") && !f.endsWith(".test.ts"),
    );
    const offenders = src.filter((f) => {
      const text = readFileSync(f, "utf8");
      return text.includes('href="/admin/teachers/staff"') || text.includes('href="/admin/mark/');
    });
    expect(offenders.map((f) => path.relative(process.cwd(), f))).toEqual([]);
  });
});
