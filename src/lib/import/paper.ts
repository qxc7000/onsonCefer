import { prisma } from "@/lib/db/client";
import { paperCreateData } from "@/lib/db/write";
import { parseReadingPaper } from "@/lib/exam/parse";
import { type Problem, validateReadingPaper } from "@/lib/exam/validate";
import { questionsOfPaper } from "@/lib/exam/types";

export type ImportResult =
  | {
      ok: true;
      id: string;
      slug: string;
      exam: string;
      skill: string;
      parts: number;
      questions: number;
      /** Published is always false. Warnings are worth reading all the same. */
      warnings: Problem[];
      url: string;
    }
  | { ok: false; stage: "parse" | "validate" | "clash"; problems: Problem[] };

/**
 * Text in the paper format to a stored draft.
 *
 * The same parser and the same validator the admin panel uses — an imported
 * paper is held to exactly the standard a typed one is, so nothing arrives
 * through the back door that could not have come through the front.
 *
 * Always a draft. There is deliberately no way to publish from here: a paper
 * a machine produced is read by a person before any candidate sees it.
 */
export async function importPaperText(text: string): Promise<ImportResult> {
  const { paper, problems } = parseReadingPaper(text);

  // The parser reports a line number; the validator reports a place in the
  // paper. Both become the same shape so a caller has one list to render.
  const asProblems = problems.map(
    (p): Problem => ({
      level: "error",
      where: `Line ${p.line}`,
      message: p.message,
    }),
  );
  if (!paper || asProblems.length > 0) {
    return { ok: false, stage: "parse", problems: asProblems };
  }

  const found = validateReadingPaper(paper);
  const errors = found.filter((p) => p.level === "error");

  /*
   * A missing Listening recording is the one error a paper may be stored
   * with. The script is written months before the audio exists, and the
   * teachers review it in the meantime; refusing the import would mean
   * the paper could not exist until the recordings did. It arrives as a
   * draft either way, and setPublished still refuses to publish it, so
   * no candidate meets a Listening paper with nothing to listen to.
   */
  const blocking = errors.filter((p) => p.code !== "NO_AUDIO");
  if (blocking.length > 0) {
    return { ok: false, stage: "validate", problems: blocking };
  }
  const missingAudio = errors.filter((p) => p.code === "NO_AUDIO");

  const clash = await prisma.paper.findUnique({ where: { slug: paper.slug } });
  if (clash) {
    return {
      ok: false,
      stage: "clash",
      problems: [
        {
          level: "error",
          where: "Paper",
          message: `A paper already exists at /${paper.slug}. Choose a different SLUG.`,
        },
      ],
    };
  }

  const created = await prisma.paper.create({
    data: paperCreateData(paper, false),
    select: { id: true },
  });

  return {
    ok: true,
    id: created.id,
    slug: paper.slug,
    exam: paper.exam,
    skill: paper.skill,
    parts: paper.parts.length,
    questions: questionsOfPaper(paper).length,
    warnings: [...missingAudio, ...found.filter((p) => p.level === "warning")],
    url: `/admin/papers/${created.id}`,
  };
}

/* ------------------------------------------------------------ revising -- */

export type ReplaceResult =
  | { ok: true; id: string; slug: string; parts: number; questions: number; warnings: Problem[]; url: string }
  | { ok: false; stage: "missing" | "published" | "parse" | "validate" | "clash"; problems: Problem[] };

const say = (where: string, message: string): Problem[] => [
  { level: "error", where, message },
];

/**
 * Replaces a draft's whole content with new text.
 *
 * Whole-paper replacement rather than field patching, because that is how a
 * machine actually revises: it regenerates the text and sends it again. The
 * old parts go with it — `paperCreateData` rebuilds them — so there is no
 * half-updated state to reason about.
 *
 * A published paper is refused. Someone may be sitting it, and silently
 * swapping the questions under them would be worse than any import error.
 */
export async function replacePaperText(
  id: string,
  text: string,
): Promise<ReplaceResult> {
  const existing = await prisma.paper.findUnique({
    where: { id },
    select: { id: true, published: true },
  });
  if (!existing) {
    return { ok: false, stage: "missing", problems: say("Paper", `No paper with id ${id}.`) };
  }
  if (existing.published) {
    return {
      ok: false,
      stage: "published",
      problems: say(
        "Paper",
        "This paper is live. Unpublish it in the admin panel before replacing its content.",
      ),
    };
  }

  const { paper, problems } = parseReadingPaper(text);
  const asProblems = problems.map(
    (p): Problem => ({ level: "error", where: `Line ${p.line}`, message: p.message }),
  );
  if (!paper || asProblems.length > 0) {
    return { ok: false, stage: "parse", problems: asProblems };
  }

  const found = validateReadingPaper(paper);
  const errors = found.filter((p) => p.level === "error");
  if (errors.length > 0) return { ok: false, stage: "validate", problems: errors };

  const clash = await prisma.paper.findUnique({
    where: { slug: paper.slug },
    select: { id: true },
  });
  if (clash && clash.id !== id) {
    return {
      ok: false,
      stage: "clash",
      problems: say("Paper", `Another paper already uses /${paper.slug}.`),
    };
  }

  // Delete and recreate in one transaction, keeping the same id so the URL
  // the caller already has stays good.
  await prisma.$transaction([
    prisma.part.deleteMany({ where: { paperId: id } }),
    prisma.paper.update({
      where: { id },
      data: { ...paperCreateData(paper, false), id: undefined },
    }),
  ]);

  return {
    ok: true,
    id,
    slug: paper.slug,
    parts: paper.parts.length,
    questions: questionsOfPaper(paper).length,
    warnings: found.filter((p) => p.level === "warning"),
    url: `/admin/papers/${id}`,
  };
}
