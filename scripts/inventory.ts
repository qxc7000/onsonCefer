import "dotenv/config";
/**
 * What is actually in the platform right now: papers, submissions and files.
 *
 * Worth having as a command because the answer lives in three places — the
 * database, the media directory, and the authored source modules — and it is
 * easy to delete one and forget the others.
 *
 * Run with: npm run inventory
 */
import { prisma } from "@/lib/db/client";
import { listMedia } from "@/lib/media";

async function main(): Promise<void> {
  const papers = await prisma.paper.findMany({
    orderBy: [{ skill: "asc" }, { slug: "asc" }],
    select: {
      slug: true,
      skill: true,
      exam: true,
      published: true,
      parts: { select: { audioId: true, imageId: true,
                         groups: { select: { _count: { select: { questions: true } } } } } },
    },
  });

  console.log("PAPERS");
  if (papers.length === 0) {
    console.log("  (none)");
  }
  for (const p of papers) {
    const questions = p.parts.reduce(
      (n, part) => n + part.groups.reduce((m, g) => m + g._count.questions, 0), 0);
    const files = p.parts.filter((part) => part.audioId ?? part.imageId).length;
    console.log(
      `  ${p.published ? "LIVE " : "draft"}  ${p.exam.toLowerCase().padEnd(15)}` +
      `${p.skill.toLowerCase().padEnd(10)}${p.slug.padEnd(22)}` +
      `${String(p.parts.length).padStart(2)} parts  ` +
      `${String(questions).padStart(2)} questions` +
      (files > 0 ? `  ${files} file(s)` : ""),
    );
  }

  const submissions = await prisma.submission.count();
  const responses = await prisma.response.count();
  console.log(`\nSUBMISSIONS  ${submissions} (${responses} answers)`);

  const files = await listMedia();
  const used = new Set<string>();
  for (const p of papers) {
    for (const part of p.parts) {
      if (part.audioId) used.add(part.audioId);
      if (part.imageId) used.add(part.imageId);
    }
  }
  const bytes = files.reduce((n, f) => n + f.bytes, 0);
  console.log(`\nFILES  ${files.length} (${(bytes / 1048576).toFixed(1)} MB)`);
  for (const f of files) {
    console.log(`  ${used.has(f.id) ? "in use " : "unused "} ${f.id.padEnd(34)}` +
                `${(f.bytes / 1048576).toFixed(1)} MB`);
  }

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
