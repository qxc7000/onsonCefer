import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Every date goes through dates.ts, in Tashkent time.
 *
 * `toLocaleDateString` and `getFullYear()` read whatever clock the
 * machine is set to. On the server that is UTC, so a sitting at 01:00
 * Tashkent was filed under the day before — in the admin filters, in the
 * teachers' queue and in the result message the bot sends. On a phone it
 * is the traveller's own zone.
 *
 * This reads the source rather than running it, because the bug is "did
 * the author reach for the built-in by habit", and that is visible.
 */

const ROOT = path.join(process.cwd(), "src");

/** dates.ts is where the conversion lives, so it is allowed to do it. */
const ALLOWED = [
  path.join("src", "lib", "i18n", "dates.ts"),
  path.join("src", "generated"),
];

const BANNED = [
  { pattern: /toLocaleDateString|toLocaleTimeString/, why: "builds a date on the machine's clock" },
  { pattern: /\.getFullYear\(\)|\.getDate\(\)|\.getMonth\(\)/, why: "reads the machine's calendar" },
  { pattern: /new Intl\.DateTimeFormat/, why: "formats on the machine's clock" },
];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return walk(full);
    return /\.(ts|tsx)$/.test(full) ? [full] : [];
  });
}

const files = walk(ROOT)
  .map((f) => path.relative(process.cwd(), f))
  .filter((f) => !ALLOWED.some((a) => f.startsWith(a)))
  .filter((f) => !f.endsWith(".test.ts") && !f.endsWith(".test.tsx"));

describe("dates", () => {
  it("has files to check", () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it("are built in Tashkent time, through dates.ts, and nowhere else", () => {
    const found: string[] = [];
    for (const file of files) {
      const source = readFileSync(path.join(process.cwd(), file), "utf8");
      for (const { pattern, why } of BANNED) {
        // A year in a footer is not a date a student reads off a booking.
        const lines = source.split("\n");
        lines.forEach((line, i) => {
          if (pattern.test(line) && !line.includes("eslint-disable") && !/©/.test(line)) {
            found.push(`${file}:${i + 1} ${why}: ${line.trim().slice(0, 80)}`);
          }
        });
      }
    }
    expect(found).toEqual([]);
  });
});
