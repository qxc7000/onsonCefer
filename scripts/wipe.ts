import "dotenv/config";
/**
 * Empties the platform: every paper, every submission, every uploaded file.
 *
 * Deliberately not reachable from the admin panel — this is a command you have
 * to mean. Run with: npm run db:wipe
 */
import { readdir, unlink } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db/client";
import { mediaDir } from "@/lib/media";

async function main(): Promise<void> {
  // Parts, groups, questions, paragraphs and options all cascade from
  // Paper, and a sitting's sections, pages, recordings and marks cascade
  // from Sitting. Two deletes clear the lot.
  const sittings = await prisma.sitting.deleteMany({});
  const papers = await prisma.paper.deleteMany({});
  console.log(`removed ${papers.count} paper(s) and ${sittings.count} sitting(s)`);

  let files = 0;
  try {
    for (const name of await readdir(/*turbopackIgnore: true*/ mediaDir())) {
      await unlink(/*turbopackIgnore: true*/ path.join(mediaDir(), name));
      files++;
    }
  } catch {
    // No media directory yet; nothing to remove.
  }
  console.log(`removed ${files} file(s) from ${mediaDir()}`);

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
