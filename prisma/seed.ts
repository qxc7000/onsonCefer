import "dotenv/config";
import { listeningPapers } from "../src/content/listening";
import { readingPapers } from "../src/content/reading";
import { speakingPapers } from "../src/content/speaking";
import { writingPapers } from "../src/content/writing";
import { prisma } from "../src/lib/db/client";
import { paperCreateData } from "../src/lib/db/write";
import type { ReadingPaper } from "../src/lib/exam/types";

/**
 * Loads the papers that were written as TypeScript modules into the database.
 * Safe to re-run: a paper with the same slug is replaced, so this doubles as a
 * way to push an edited source file into the database.
 */

async function upsertPaper(paper: ReadingPaper): Promise<void> {
  // Replace rather than merge. Cascades clear the parts and everything under
  // them, so a removed question cannot linger.
  await prisma.paper.deleteMany({ where: { slug: paper.slug } });

  // Authored papers are what the site is meant to serve, so they go in live.
  await prisma.paper.create({ data: paperCreateData(paper, true) });

  console.log(`seeded ${paper.slug} — ${paper.parts.length} parts`);
}

async function main(): Promise<void> {
  for (const paper of [
    ...readingPapers,
    ...listeningPapers,
    ...writingPapers,
    ...speakingPapers,
  ]) {
    await upsertPaper(paper);
  }
  const total = await prisma.question.count();
  console.log(`done — ${total} questions in the database`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
