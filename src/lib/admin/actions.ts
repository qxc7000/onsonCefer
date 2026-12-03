"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/client";
import { getPaperForEdit } from "@/lib/db/admin";
import { EXAM_TO_DB, SKILL_TO_DB } from "@/lib/db/map";
import { paperCreateData } from "@/lib/db/write";
import { isExamId, isSkillId, shapeOf, specFor } from "@/lib/exam/spec";
import { hasErrors } from "@/lib/exam/validate";
import { passwordMatches } from "@/lib/admin/password";
import { createSessionToken, sessionCookie } from "@/lib/admin/session";

/* ------------------------------------------------------------------ auth -- */

export async function signIn(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/admin");

  if (!passwordMatches(password)) {
    redirect(`/admin/login?error=1&next=${encodeURIComponent(next)}`);
  }

  const store = await cookies();
  store.set(sessionCookie.name, await createSessionToken(), sessionCookie.options);
  redirect(next.startsWith("/admin") ? next : "/admin");
}

export async function signOut() {
  const store = await cookies();
  store.delete(sessionCookie.name);
  redirect("/admin/login");
}

/* ----------------------------------------------------------------- paper -- */

function refresh(paperId?: string) {
  revalidatePath("/admin");
  if (paperId) revalidatePath(`/admin/papers/${paperId}`);
  revalidatePath("/test");
  // Every exam and section list, since a publish can change any of them.
  revalidatePath("/test/[exam]", "page");
  revalidatePath("/test/[exam]/[skill]", "page");
  revalidatePath("/faq");
}

/** A new Reading paper, with its five empty parts already in place. */
/**
 * A new empty paper for one exam and section, with the right number of parts
 * already in place — five for multilevel Reading, two for Writing, and so on.
 * The shape comes from the spec rather than being hardcoded, so the panel can
 * never create a paper the validator would reject on its part count alone.
 */
export async function createPaper(formData: FormData) {
  const exam = String(formData.get("exam") ?? "multilevel");
  const skill = String(formData.get("skill") ?? "reading");
  if (!isExamId(exam) || !isSkillId(skill)) {
    throw new Error(`Cannot create a ${exam} ${skill} paper.`);
  }

  const spec = specFor(exam);
  const section = shapeOf(spec, skill);
  const dbSkill = SKILL_TO_DB[skill];

  const count = await prisma.paper.count({ where: { skill: dbSkill, exam: EXAM_TO_DB[exam] } });
  const n = count + 1;
  const prefix = exam === "ielts-academic" ? "ielts" : "multilevel";

  const paper = await prisma.paper.create({
    data: {
      slug: `${prefix}-${skill}-paper-${n}`,
      skill: dbSkill,
      exam: EXAM_TO_DB[exam],
      title: `${spec.name} ${section.name} Paper ${n}`,
      summary: "",
      seconds: section.seconds,
      published: false,
      parts: {
        create: Array.from({ length: section.parts }, (_, index) => ({
          number: index + 1,
          instruction: "",
          title: "",
          layout: "PASSAGE" as const,
          // The sections with no questions get no empty group to puzzle over.
          groups:
            section.questions > 0
              ? { create: [{ instruction: "", order: 0 }] }
              : undefined,
          // Sensible starting points for the per-skill fields, so a new paper
          // is not immediately invalid for want of a number.
          wordTarget: skill === "writing" ? (index === 0 ? 150 : 250) : null,
          prepSeconds: skill === "speaking" ? 60 : null,
          speakSeconds: skill === "speaking" ? 120 : null,
        })),
      },
    },
  });

  refresh();
  redirect(`/admin/papers/${paper.id}`);
}

export async function updatePaper(formData: FormData) {
  const id = String(formData.get("id"));
  const minutes = Number(formData.get("minutes"));

  await prisma.paper.update({
    where: { id },
    data: {
      title: String(formData.get("title") ?? "").trim(),
      slug: String(formData.get("slug") ?? "").trim(),
      summary: String(formData.get("summary") ?? "").trim(),
      seconds: Number.isFinite(minutes) && minutes > 0 ? minutes * 60 : 3600,
    },
  });

  refresh(id);
}

/** Publishing is refused while the paper still has errors. */
export async function setPublished(formData: FormData) {
  const id = String(formData.get("id"));
  const publish = String(formData.get("publish")) === "true";

  if (publish) {
    const found = await getPaperForEdit(id);
    if (!found || hasErrors(found.problems)) {
      redirect(`/admin/papers/${id}?blocked=1`);
    }
  }

  await prisma.paper.update({ where: { id }, data: { published: publish } });
  refresh(id);
}

export async function deletePaper(formData: FormData) {
  const id = String(formData.get("id"));
  await prisma.paper.delete({ where: { id } });
  refresh();
  redirect("/admin/papers");
}

/* ------------------------------------------------------------------ part -- */

export async function updatePart(formData: FormData) {
  const id = String(formData.get("id"));
  const paperId = String(formData.get("paperId"));

  /**
   * The form shows only the fields that section uses, so a field that was not
   * rendered must be left alone rather than written as empty — otherwise
   * saving a Listening part would quietly wipe its list heading.
   */
  const text = (name: string) =>
    formData.has(name)
      ? { [name]: String(formData.get(name) ?? "").trim() || null }
      : {};

  const whole = (name: string) => {
    if (!formData.has(name)) return {};
    const raw = String(formData.get(name) ?? "").trim();
    if (raw === "") return { [name]: null };
    const value = Number(raw);
    return Number.isInteger(value) && value >= 0 ? { [name]: value } : {};
  };

  await prisma.part.update({
    where: { id },
    data: {
      instruction: String(formData.get("instruction") ?? "").trim(),
      title: String(formData.get("title") ?? "").trim(),
      ...text("intro"),
      ...text("optionsTitle"),
      ...(formData.has("layout")
        ? {
            layout:
              String(formData.get("layout")) === "TEXTS"
                ? ("TEXTS" as const)
                : ("PASSAGE" as const),
          }
        : {}),

      // Listening, Writing and Speaking.
      ...text("audioId"),
      ...whole("audioSeconds"),
      ...whole("wordTarget"),
      ...text("imageId"),
      ...whole("prepSeconds"),
      ...whole("speakSeconds"),
    },
  });

  refresh(paperId);
  revalidatePath(`/admin/papers/${paperId}/parts/${id}`);
}

/* ------------------------------------------------------------- paragraph -- */

export async function addParagraph(formData: FormData) {
  const partId = String(formData.get("partId"));
  const count = await prisma.paragraph.count({ where: { partId } });
  await prisma.paragraph.create({
    data: { partId, text: "", label: null, order: count },
  });
  revalidatePath(`/admin/papers/${formData.get("paperId")}/parts/${partId}`);
}

/**
 * Saves every paragraph in the part at once. One form and one button for the
 * whole passage, rather than a save button per paragraph.
 */
export async function saveParagraphs(formData: FormData) {
  const ids = formData.getAll("paragraphId").map(String);

  await prisma.$transaction(
    ids.map((id) =>
      prisma.paragraph.update({
        where: { id },
        data: {
          label: String(formData.get(`label-${id}`) ?? "").trim() || null,
          text: String(formData.get(`text-${id}`) ?? ""),
        },
      }),
    ),
  );

  revalidatePath(`/admin/papers/${formData.get("paperId")}/parts/${formData.get("partId")}`);
  refresh(String(formData.get("paperId")));
}

export async function deleteParagraph(formData: FormData) {
  const id = String(formData.get("id"));
  await prisma.paragraph.delete({ where: { id } });
  revalidatePath(`/admin/papers/${formData.get("paperId")}/parts/${formData.get("partId")}`);
  refresh(String(formData.get("paperId")));
}

/* ---------------------------------------------------------------- option -- */

export async function addOption(formData: FormData) {
  const partId = String(formData.get("partId"));
  const existing = await prisma.matchOption.findMany({ where: { partId } });
  const letters = "ABCDEFGHIJKLMNOP".split("");
  const next = letters.find((l) => !existing.some((o) => o.letter === l)) ?? "?";
  await prisma.matchOption.create({
    data: { partId, letter: next, text: "", order: existing.length },
  });
  revalidatePath(`/admin/papers/${formData.get("paperId")}/parts/${partId}`);
}

/** Saves the whole lettered list at once. */
export async function saveOptions(formData: FormData) {
  const ids = formData.getAll("optionId").map(String);

  await prisma.$transaction(
    ids.map((id) =>
      prisma.matchOption.update({
        where: { id },
        data: { text: String(formData.get(`option-${id}`) ?? "") },
      }),
    ),
  );

  revalidatePath(`/admin/papers/${formData.get("paperId")}/parts/${formData.get("partId")}`);
  refresh(String(formData.get("paperId")));
}

export async function deleteOption(formData: FormData) {
  const id = String(formData.get("id"));
  await prisma.matchOption.delete({ where: { id } });
  revalidatePath(`/admin/papers/${formData.get("paperId")}/parts/${formData.get("partId")}`);
  refresh(String(formData.get("paperId")));
}

/* --------------------------------------------------------------- question -- */

export async function addQuestion(formData: FormData) {
  const partId = String(formData.get("partId"));
  const kind = String(formData.get("kind"));

  let group = await prisma.group.findFirst({
    where: { partId },
    orderBy: { order: "desc" },
  });
  if (!group) {
    group = await prisma.group.create({
      data: { partId, instruction: "", order: 0 },
    });
  }

  // Carry on from the highest number already used anywhere in the paper.
  const part = await prisma.part.findUnique({ where: { id: partId } });
  const highest = await prisma.question.aggregate({
    where: { group: { part: { paperId: part?.paperId } } },
    _max: { number: true },
  });
  const order = await prisma.question.count({ where: { groupId: group.id } });

  await prisma.question.create({
    data: {
      groupId: group.id,
      number: (highest._max.number ?? 0) + 1,
      order,
      kind:
        kind === "TRUE_FALSE" || kind === "MATCH" || kind === "GAP"
          ? kind
          : "CHOICE",
      choices: kind === "CHOICE" ? ["", "", "", ""] : [],
      accepted: [],
    },
  });

  revalidatePath(`/admin/papers/${formData.get("paperId")}/parts/${partId}`);
  refresh(String(formData.get("paperId")));
}

export async function updateQuestion(formData: FormData) {
  const id = String(formData.get("id"));
  const kind = String(formData.get("kind"));
  const number = Number(formData.get("number"));

  const data: Record<string, unknown> = {
    number: Number.isFinite(number) ? number : 1,
  };

  if (kind === "CHOICE") {
    const choices = [0, 1, 2, 3]
      .map((i) => String(formData.get(`choice${i}`) ?? "").trim())
      .filter((c) => c !== "");
    const index = Number(formData.get("answerIndex"));
    data.prompt = String(formData.get("prompt") ?? "").trim();
    data.choices = choices;
    data.answerIndex = Number.isFinite(index) ? index : 0;
  } else if (kind === "TRUE_FALSE") {
    data.prompt = String(formData.get("prompt") ?? "").trim();
    const tf = String(formData.get("answerTf"));
    data.answerTf = tf === "FALSE_" || tf === "NO_INFO" ? tf : "TRUE_";
  } else if (kind === "MATCH") {
    data.label = String(formData.get("label") ?? "").trim();
    data.answerLetter = String(formData.get("answerLetter") ?? "").trim();
  } else if (kind === "GAP") {
    data.sentence = String(formData.get("sentence") ?? "").trim() || null;
    data.accepted = String(formData.get("accepted") ?? "")
      .split("/")
      .map((a) => a.trim())
      .filter((a) => a !== "");
  }

  await prisma.question.update({ where: { id }, data });
  revalidatePath(`/admin/papers/${formData.get("paperId")}/parts/${formData.get("partId")}`);
  refresh(String(formData.get("paperId")));
}

export async function deleteQuestion(formData: FormData) {
  const id = String(formData.get("id"));
  await prisma.question.delete({ where: { id } });
  revalidatePath(`/admin/papers/${formData.get("paperId")}/parts/${formData.get("partId")}`);
  refresh(String(formData.get("paperId")));
}

export async function updateGroup(formData: FormData) {
  const id = String(formData.get("id"));
  await prisma.group.update({
    where: { id },
    data: { instruction: String(formData.get("instruction") ?? "").trim() },
  });
  revalidatePath(`/admin/papers/${formData.get("paperId")}/parts/${formData.get("partId")}`);
}

export async function addGroup(formData: FormData) {
  const partId = String(formData.get("partId"));
  const count = await prisma.group.count({ where: { partId } });
  await prisma.group.create({ data: { partId, instruction: "", order: count } });
  revalidatePath(`/admin/papers/${formData.get("paperId")}/parts/${partId}`);
}

/* ---------------------------------------------------------------- import -- */

export type PartSummary = {
  number: number;
  title: string;
  paragraphs: number;
  options: number;
  questions: number;
  range: string;
};

export type CheckResult = {
  ok: boolean;
  /** Problems from reading the text itself, with line numbers. */
  parse: { line: number; message: string }[];
  /** Problems with the paper as content — the same rules the panel enforces. */
  content: { level: "error" | "warning"; where: string; message: string }[];
  paper: { title: string; slug: string; minutes: number; questions: number } | null;
  parts: PartSummary[];
};

/** Reads pasted text and reports everything wrong with it. Writes nothing. */
export async function checkPastedPaper(text: string): Promise<CheckResult> {
  const { parseReadingPaper } = await import("@/lib/exam/parse");
  const { validateReadingPaper } = await import("@/lib/exam/validate");
  const { questionsOfPaper, questionsOfPart } = await import("@/lib/exam/types");

  const { paper, problems } = parseReadingPaper(text);
  if (!paper) {
    return { ok: false, parse: problems, content: [], paper: null, parts: [] };
  }

  const content = validateReadingPaper(paper);

  const parts: PartSummary[] = paper.parts.map((part) => {
    const numbers = questionsOfPart(part).map((q) => q.number);
    return {
      number: part.part,
      title: part.passage.title,
      paragraphs: part.passage.paragraphs.length,
      options: part.options?.length ?? 0,
      questions: numbers.length,
      range:
        numbers.length === 0
          ? "—"
          : `Q${Math.min(...numbers)}–${Math.max(...numbers)}`,
    };
  });

  const errors =
    problems.length > 0 || content.some((p) => p.level === "error");

  return {
    ok: !errors,
    parse: problems,
    content,
    paper: {
      title: paper.title,
      slug: paper.slug,
      minutes: Math.round(paper.seconds / 60),
      questions: questionsOfPaper(paper).length,
    },
    parts,
  };
}

/**
 * Saves a pasted paper. Re-parses and re-validates here rather than trusting
 * whatever the browser decided — the check above is for the author's benefit,
 * this is the gate.
 */
export async function savePastedPaper(text: string): Promise<{ error: string } | never> {
  const { parseReadingPaper } = await import("@/lib/exam/parse");
  const { validateReadingPaper, hasErrors } = await import("@/lib/exam/validate");

  const { paper, problems } = parseReadingPaper(text);
  if (!paper) return { error: "Could not read the text at all." };
  if (problems.length > 0) {
    return { error: `${problems.length} problem(s) reading the text — fix them first.` };
  }
  if (hasErrors(validateReadingPaper(paper))) {
    return { error: "The paper still has content errors — fix them first." };
  }

  const clash = await prisma.paper.findUnique({ where: { slug: paper.slug } });
  if (clash) {
    return { error: `A paper already exists at /${paper.slug}. Change the SLUG.` };
  }

  // Always a draft: the panel must look at it before candidates can.
  const created = await prisma.paper.create({
    data: paperCreateData(paper, false),
    select: { id: true },
  });

  refresh();
  redirect(`/admin/papers/${created.id}`);
}

/**
 * Removes an uploaded file. Refuses while a paper still points at it —
 * deleting the recording out from under a published Listening paper would
 * leave a candidate with a player that plays nothing.
 */
export async function deleteMediaFile(
  id: string,
): Promise<{ error: string } | { ok: true }> {
  const { deleteMedia, isMediaId } = await import("@/lib/media");

  if (!isMediaId(id)) return { error: "Not a file id." };

  const inUse = await prisma.part.findFirst({
    where: { OR: [{ audioId: id }, { imageId: id }] },
    select: { number: true, paper: { select: { title: true } } },
  });
  if (inUse) {
    return {
      error: `${inUse.paper.title} · Part ${inUse.number} still uses this file. Change the paper first.`,
    };
  }

  if (!(await deleteMedia(id))) return { error: "The file was already gone." };

  revalidatePath("/admin/media");
  return { ok: true };
}
