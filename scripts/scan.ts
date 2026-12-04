import { buildMap } from "@/lib/scan/map";
import { ScannedPdf, readPdf } from "@/lib/scan/pdf";
import { ALL_EXAMS, shapeOf, type ExamId } from "@/lib/exam/spec";

/**
 * What is in a PDF, and where.
 *
 *   npm run scan paper.pdf [--exam ielts-academic]
 *
 * It extracts nothing and imports nothing. It reports what it found and the
 * line it found it on, so a boundary you disagree with can be corrected
 * before any of the expensive work runs.
 */
async function main() {
  try {
    await scan();
  } catch (error) {
    if (error instanceof ScannedPdf) {
      console.error(`\n  ${error.message}\n`);
      console.error("  Use a PDF that contains real text — one you can select and copy");
      console.error("  words out of in a PDF reader. Reading pictures of pages needs a");
      console.error("  model that can see, which is a separate job and not built yet.\n");
      console.error("  To try anyway, with OCR and its mistakes:  npm run scan <file> -- --ocr\n");
      process.exit(1);
    }
    throw error;
  }
}

async function scan() {
  const args = process.argv.slice(2);
  const path = args.find((a) => !a.startsWith("--"));
  if (!path) {
    console.error("Usage: npm run scan <file.pdf> [--exam ielts-academic]");
    process.exit(1);
  }

  const examArg = args[args.indexOf("--exam") + 1];
  const exam: ExamId =
    examArg === "multilevel" ? "multilevel" : "ielts-academic";
  const spec = ALL_EXAMS.find((e) => e.id === exam)!;

  console.log(`\nReading ${path}…`);
  let announced = false;

  const doc = await readPdf(path, {
    ocr: args.includes("--ocr"),
    onPage(done, total) {
      if (!announced) {
        console.log("  Reading the pages with OCR. This takes a few minutes and is less accurate.");
        announced = true;
      }
      if (done % 10 === 0 || done === total) {
        process.stdout.write(`\r  page ${done} of ${total}   `);
      }
      if (done === total) process.stdout.write("\n");
    },
  });
  const map = buildMap(doc);

  console.log(`${map.pages} pages · ${map.scanned ? "scanned images" : "has a text layer"}`);
  if (map.scanned) {
    console.log("  A scan: the pages were read with OCR, which is enough for headings.");
  }
  if (map.answerPages.length > 0) {
    console.log(`  Answer key looks to start on page ${Math.min(...map.answerPages)}.`);
  }

  if (map.found.length === 0) {
    console.log("\nNo sections recognised. The first 12 lines that could be headings:\n");
    for (const mark of map.marks.slice(0, 12)) {
      console.log(`  p${String(mark.page).padStart(3)}  ${mark.kind.padEnd(9)} ${mark.line}`);
    }
    console.log("\nIf the headings in this file look different, say so and the patterns can be widened.");
    process.exit(0);
  }

  console.log(`\nChecked against ${spec.name}. Pages are positions in the file, not printed numbers.\n`);

  const tests = [...new Set(map.found.map((f) => f.test))].sort((a, b) => a - b);
  for (const test of tests) {
    console.log(`  Test ${test}`);
    for (const found of map.found.filter((f) => f.test === test)) {
      const want = shapeOf(spec, found.skill);
      const partsOk = found.parts === want.parts;
      const qsOk = want.questions === 0 || found.questions === want.questions;
      const mark = partsOk && qsOk ? "ok" : "short";

      console.log(
        `    ${found.skill.padEnd(10)} p${String(found.startPage).padStart(3)}–${String(found.endPage).padEnd(3)}` +
          `  ${found.parts}/${want.parts} parts` +
          (want.questions > 0 ? `  ${found.questions}/${want.questions} questions` : "              ") +
          `  ${mark}`,
      );
      console.log(`                 from: "${found.evidence}"`);
    }
    console.log("");
  }

  const complete = map.found.filter((f) => {
    const want = shapeOf(spec, f.skill);
    return f.parts === want.parts && (want.questions === 0 || f.questions === want.questions);
  });
  console.log(
    `${complete.length} of ${map.found.length} sections look complete. Nothing has been imported.`,
  );
  process.exit(0);
}

main();
