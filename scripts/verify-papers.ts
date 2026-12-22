import "dotenv/config";
/**
 * Checks every paper the platform holds against the rules its exam and section
 * impose, and checks that the database round-trips a paper unchanged.
 *
 * Content now lives in the database and is added through the admin panel, so
 * this reads from there. Anything still authored as a source module is checked
 * too, and compared with its stored copy.
 *
 * Run with: npm run verify
 */
import { listeningPapers } from "@/content/listening";
import { readingPapers } from "@/content/reading";
import { speakingPapers } from "@/content/speaking";
import { writingPapers } from "@/content/writing";
import { prisma } from "@/lib/db/client";
import { listAllPapers, toDomainPaper } from "@/lib/db/admin";
import { getPaper } from "@/lib/db/papers";
import { gradePaper } from "@/lib/exam/grade";
import { type AnswerSheet } from "@/lib/exam/grade";
import { EXAM_FROM_DB, SKILL_FROM_DB } from "@/lib/db/map";
import { hasErrors, validateReadingPaper } from "@/lib/exam/validate";
import { questionsOfPaper, type ReadingPaper } from "@/lib/exam/types";
import { countWords } from "@/lib/exam/words";
import { mediaSize } from "@/lib/media";

let bad = 0;
const fail = (m: string) => { console.log("FAIL " + m); bad++; };
const pass = (m: string) => console.log("PASS " + m);
const check = (ok: boolean, m: string) => (ok ? pass(m) : fail(m));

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
  JSON.stringify(stable({
    ...p,
    parts: p.parts.map((t) => ({ ...t, layout: t.layout ?? "passage" })),
  }));

/**
 * The same, without the Listening script.
 *
 * The script is staff-only — it is what a teacher reviews and what the
 * recording is made from, and a candidate who could read it would not
 * need to listen. The public loader therefore leaves it behind on
 * purpose, so comparing the two loaders has to leave it behind too.
 */
const canonicalShared = (p: ReadingPaper) =>
  canonical({
    ...p,
    parts: p.parts.map((t) => {
      const shared = { ...t };
      delete shared.script;
      return shared;
    }),
  });

async function main(): Promise<void> {
  // ---- authored source modules, if any remain -----------------------------
  const authored = [
    ...readingPapers, ...listeningPapers, ...writingPapers, ...speakingPapers,
  ];
  console.log(`AUTHORED SOURCE — ${authored.length} paper(s)`);
  for (const paper of authored) {
    const problems = validateReadingPaper(paper);
    if (hasErrors(problems)) {
      fail(
        `${paper.slug}: ` +
          problems
            .filter((p) => p.level === "error")
            .map((p) => `${p.where}: ${p.message}`)
            .join("; "),
      );
    } else {
      pass(`${paper.slug} passes every rule for ${paper.exam} ${paper.skill}`);
    }
  }

  // ---- everything stored ---------------------------------------------------
  const stored = await listAllPapers();
  console.log(`\nIN THE DATABASE — ${stored.length} paper(s)`);
  if (stored.length === 0) {
    console.log("  (nothing stored — add a paper through the admin panel)");
  }

  for (const summary of stored) {
    const row = await prisma.paper.findUnique({
      where: { id: summary.id },
      include: {
        parts: {
          orderBy: { number: "asc" },
          include: {
            paragraphs: { orderBy: { order: "asc" } },
            options: { orderBy: { order: "asc" } },
            groups: {
              orderBy: { order: "asc" },
              include: { questions: { orderBy: { order: "asc" } } },
            },
          },
        },
      },
    });
    if (!row) { fail(`${summary.slug} vanished between queries`); continue; }

    const paper = toDomainPaper(row);
    const errors = validateReadingPaper(paper).filter((p) => p.level === "error");

    // A draft is allowed to be incomplete; a published paper is not.
    if (row.published) {
      check(errors.length === 0,
        errors.length === 0
          ? `${paper.slug} is published and passes every rule`
          : `${paper.slug} is PUBLISHED with ${errors.length} error(s): ` +
            errors.map((p) => `${p.where}: ${p.message}`).join("; "));
    } else {
      console.log(`  draft ${paper.slug} — ${errors.length} error(s) outstanding`);
    }

    // Every file a paper points at must actually exist on disk.
    for (const part of paper.parts) {
      for (const [what, id] of [["audio", part.audio?.id],
                                ["image", part.writing?.imageId]] as const) {
        if (!id) continue;
        check(await mediaSize(id) !== null,
          `${paper.slug} part ${part.part}: ${what} ${id} ` +
          (await mediaSize(id) !== null ? "is on disk" : "IS MISSING"));
      }
    }

    // A published, auto-marked paper must mark a perfect sheet as full marks.
    const questions = questionsOfPaper(paper);
    if (row.published && questions.length > 0) {
      const perfect: AnswerSheet = {};
      for (const q of questions) {
        perfect[q.number] =
          q.kind === "choice" ? String(q.answer)
          : q.kind === "gap" ? q.accepted[0]
          : q.answer;
      }
      const result = gradePaper(paper, perfect);
      check(result.score === questions.length,
        `${paper.slug}: a perfect sheet scores ${result.score}/${questions.length}`);
      check(gradePaper(paper, {}).score === 0,
        `${paper.slug}: an empty sheet scores 0`);
    }

    // The public loader must agree with the admin loader, and must refuse to
    // serve anything unpublished.
    const live = await getPaper(
      EXAM_FROM_DB[row.exam], SKILL_FROM_DB[row.skill], paper.slug);
    if (row.published) {
      check(live !== null && canonicalShared(live) === canonicalShared(paper),
        `${paper.slug} round-trips identically to what the panel shows`);
      // The one thing the two loaders must *not* agree on.
      check((live?.parts ?? []).every((t) => t.script === undefined),
        `${paper.slug} carries no Listening script to a candidate`);
    } else {
      check(live === null, `${paper.slug} is a draft and stays invisible to candidates`);
    }

    // A source module of the same slug must match what is stored.
    const source = authored.find((p) => p.slug === paper.slug);
    if (source) {
      check(canonical(source) === canonical(paper),
        `${paper.slug} matches its source module`);
    }
  }

  // ---- pure rules, always worth checking -----------------------------------
  console.log("\nWORD COUNTING");
  const wordCases: [string, number][] = [
    ["", 0], ["   ", 0], ["one", 1], ["  two   words  ", 2],
    ["line\nbreaks\tcount", 3], ["a well-known problem", 3],
    ["I have 1,500 reasons", 4], ["— ... !", 0],
  ];
  for (const [text, expected] of wordCases) {
    check(countWords(text) === expected,
      `${JSON.stringify(text)} counts as ${countWords(text)} (expected ${expected})`);
  }

  console.log(bad === 0 ? "\nALL CHECKS PASSED" : `\n${bad} FAILURE(S)`);
  await prisma.$disconnect();
  process.exit(bad === 0 ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });
