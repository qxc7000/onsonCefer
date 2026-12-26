import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { workUrl } from "./media-id";

/**
 * A candidate's work does not sit on a public URL.
 *
 * Writing photos carry handwriting and, until the answer sheet changes, a
 * name; recordings carry a voice. They were served by `/api/media`, which
 * checks nothing and tells every proxy to keep a copy for a year. The
 * ids are random, but a link that escapes opens for anyone who has it —
 * including a teacher whose role was taken away months ago.
 */

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("where candidate work is served from", () => {
  it("builds /api/work URLs, never /api/media", () => {
    expect(workUrl("abc123.jpg")).toBe("/api/work/abc123.jpg");
  });

  it("is the only place the admin builds a page or recording URL", () => {
    const source = read("src/lib/admin/sittings.ts");
    expect(source).not.toMatch(/\/api\/media\/\$\{(p|r)\.mediaId\}/);
    expect(source).toContain("workUrl(");
  });

  it("answers private, no-store and never caches", () => {
    const route = read("src/app/api/work/[id]/route.ts");
    expect(route).toContain('"cache-control": "private, no-store"');
    expect(route).not.toContain("max-age=31536000");
  });

  it("refuses with 404, so a stolen link cannot be confirmed", () => {
    const route = read("src/app/api/work/[id]/route.ts");
    expect(route).not.toMatch(/status: 403/);
    expect(route).toMatch(/status: 404/);
  });

  it("asks who is there before it reads the file", () => {
    const route = read("src/app/api/work/[id]/route.ts");
    const asks = route.indexOf("mayOpenWork");
    const reads = route.indexOf("readMedia(id)");
    expect(asks).toBeGreaterThan(-1);
    expect(reads).toBeGreaterThan(asks);
  });

  it("lets exam files stay public, where caching is right", () => {
    const media = read("src/app/api/media/[id]/route.ts");
    expect(media).toContain("public, max-age=31536000, immutable");
  });
});

describe("the marking screen", () => {
  it("is given no way to name the candidate", () => {
    // B2: the marking item selects no student fields. Keep it that way.
    const source = read("src/lib/admin/marking.ts");
    for (const leak of ["firstName", "lastName", "fullName", "username", "phone", "telegramId"]) {
      expect(source).not.toContain(leak);
    }
  });
});
