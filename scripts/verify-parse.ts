import "dotenv/config";
/**
 * Round-trips the authored papers through the paste format: serialise to text,
 * parse it back, and check nothing changed. If this passes, the paste importer
 * can reproduce a paper we already know is correct.
 * Run with: npm run verify:parse
 */
import { listeningPapers } from "@/content/listening";
import { readingPapers } from "@/content/reading";
import { speakingPapers } from "@/content/speaking";
import { writingPapers } from "@/content/writing";
import { parseReadingPaper } from "@/lib/exam/parse";
import { serialiseReadingPaper } from "@/lib/exam/serialise";
import { validateReadingPaper, hasErrors } from "@/lib/exam/validate";
import { questionsOfPaper, type ReadingPaper } from "@/lib/exam/types";

let bad = 0;
const fail = (m: string) => { console.log("FAIL " + m); bad++; };
const pass = (m: string) => console.log("PASS " + m);

/** Stable JSON: sorted keys, dropped undefined, documented defaults filled. */
const stable = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(stable);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, stable(v)]),
    );
  }
  return value;
};
const canonical = (p: ReadingPaper) =>
  JSON.stringify(stable({ ...p, parts: p.parts.map((t) => ({ ...t, layout: t.layout ?? "passage" })) }));

// Every section, so the grammar is proven for all four and not just Reading.
const authored = [
  ...readingPapers,
  ...listeningPapers,
  ...writingPapers,
  ...speakingPapers,
];

for (const source of authored) {
  console.log(`\n===== ${source.slug} =====`);

  const text = serialiseReadingPaper(source);
  console.log(`serialised to ${text.split("\n").length} lines, ${text.length} chars`);

  const { paper, problems } = parseReadingPaper(text);

  problems.length === 0
    ? pass("parsed with no complaints")
    : (() => { fail(`${problems.length} parse problems`); problems.slice(0, 5).forEach((p) => console.log(`  line ${p.line}: ${p.message}`)); })();

  if (!paper) { fail("no paper returned"); continue; }

  questionsOfPaper(paper).length === questionsOfPaper(source).length
    ? pass(`${questionsOfPaper(paper).length} questions, same as the source`)
    : fail(`${questionsOfPaper(paper).length} questions vs ${questionsOfPaper(source).length} in the source`);

  canonical(paper) === canonical(source)
    ? pass("round-trip is identical to the source paper")
    : (() => {
        fail("round-trip differs");
        for (let i = 0; i < source.parts.length; i++) {
          const a = source.parts[i] as unknown as Record<string, unknown>;
          const b = (paper.parts[i] ?? {}) as unknown as Record<string, unknown>;
          for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
            const left = k === "layout" ? (a[k] ?? "passage") : a[k];
            const right = k === "layout" ? (b[k] ?? "passage") : b[k];
            if (JSON.stringify(stable(left)) !== JSON.stringify(stable(right))) {
              console.log(`  part ${source.parts[i].part} differs at "${k}"`);
            }
          }
        }
      })();

  const v = validateReadingPaper(paper);
  !hasErrors(v)
    ? pass("the parsed paper passes every content rule")
    : (() => { fail("parsed paper has validation errors"); v.filter((p) => p.level === "error").slice(0, 5).forEach((p) => console.log(`  ${p.where}: ${p.message}`)); })();
}

// ---- deliberately broken input should be caught, not silently accepted ----
console.log("\n===== error reporting =====");
const checks: [string, string, string][] = [
  ["no title", `SLUG x\n\n=== PART 1\nTITLE T\n\ntext\n`, "No TITLE"],
  ["no parts", `TITLE T\nSLUG x\n`, "No parts found"],
  ["choice with no star", `TITLE T\nSLUG x\n\n=== PART 1\nTITLE T\n\ntext\n\nQUESTIONS\n1 CHOICE Why?\n- a\n- b\n`, "no option marked correct"],
  ["two stars", `TITLE T\nSLUG x\n\n=== PART 1\nTITLE T\n\ntext\n\nQUESTIONS\n1 CHOICE Why?\n* a\n* b\n`, "more than one option"],
  ["bad TF answer", `TITLE T\nSLUG x\n\n=== PART 1\nTITLE T\n\ntext\n\nQUESTIONS\n1 TF Claim.\n= MAYBE\n`, "TRUE/FALSE/NI or YES/NO/NG"],
  ["orphan answer", `TITLE T\nSLUG x\n\n=== PART 1\nTITLE T\n\ntext\n\nQUESTIONS\n= pigment\n`, "has no question above it"],
  ["gap with no answer", `TITLE T\nSLUG x\n\n=== PART 1\nTITLE T\n\ntext\n\nQUESTIONS\n1 GAP\n`, "no answer"],
];
for (const [name, input, expect] of checks) {
  const { problems } = parseReadingPaper(input);
  const caught = problems.some((p) => p.message.toLowerCase().includes(expect.toLowerCase()));
  caught ? pass(`${name}: reported`) : fail(`${name}: not reported (got ${problems.length}: ${problems.map((p) => p.message).join(" | ").slice(0, 120)})`);
}

console.log(bad === 0 ? "\nALL CHECKS PASSED" : `\n${bad} FAILURES`);
