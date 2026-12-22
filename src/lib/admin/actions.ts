"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/client";
import { SLUG_PREFIX, getPaperForEdit } from "@/lib/db/admin";
import { EXAM_TO_DB, SKILL_FROM_DB, SKILL_TO_DB } from "@/lib/db/map";
import { limitSeconds } from "@/lib/centre/progress";
import type { ExamId, SkillId } from "@/lib/exam/spec";
import { isExamId, isSkillId, shapeOf, specFor } from "@/lib/exam/spec";
import { hasErrors } from "@/lib/exam/validate";
import { requireSuperAdmin } from "@/lib/admin/auth";
import { record } from "@/lib/admin/audit";
import { areaOf, canAccess, homeFor } from "@/lib/admin/roles";
import { createSessionToken, sessionCookie } from "@/lib/admin/session";
import { authenticate, seedSuperAdmin } from "@/lib/admin/users";

/**
 * How long after a section's clock runs out it still counts as being sat.
 * It covers a slow hand-in, not a candidate who closed the browser.
 */
const UNPUBLISH_GRACE_SECONDS = 30 * 60;

/* ------------------------------------------------------------------ auth -- */

export async function signIn(formData: FormData) {
  const login = String(formData.get("login") ?? "");
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "");

  // The first boot has no accounts at all. Seeding here rather than at import
  // time keeps the throw-on-unset-ADMIN_PASSWORD behaviour attached to an
  // actual attempt to sign in, where someone is there to read the error.
  await seedSuperAdmin();

  const user = await authenticate(login, password);
  if (!user) {
    // One message for every failure. Saying which half was wrong tells an
    // attacker which logins exist.
    redirect(`/admin/login?error=1&next=${encodeURIComponent(next)}`);
  }

  await record({
    userId: user.id,
    action: "user.sign-in",
    entity: "User",
    entityId: user.id,
    after: { login: user.login, role: user.role },
  });

  const store = await cookies();
  store.set(
    sessionCookie.name,
    await createSessionToken({ userId: user.id, role: user.role, name: user.name }),
    sessionCookie.options,
  );

  // Only follow `next` if this person may actually go there; otherwise their
  // own home. A teacher who hit /admin and was bounced to the login page must
  // not be sent back to /admin on success.
  const area = next.startsWith("/") ? areaOf(next) : null;
  redirect(area && canAccess(user.role, area) ? next : homeFor());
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
  revalidatePath("/admin/papers");
  // The centre PCs read which paper is in use, and a publish can change it.
  revalidatePath("/centre");
  revalidatePath("/faq");
}

/**
 * The data for one empty paper, shaped by its section's rules: the right
 * number of parts, the right length, and the per-skill fields already filled
 * with sensible numbers so a new paper is never invalid for want of one.
 */
function blankPaper(exam: ExamId, skill: SkillId, slug: string, title: string) {
  const section = shapeOf(specFor(exam), skill);

  return {
    slug,
    skill: SKILL_TO_DB[skill],
    exam: EXAM_TO_DB[exam],
    title,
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
        // Where the exam publishes a per-part shape, a blank part is born
        // with it. Otherwise a new multilevel Speaking paper would arrive
        // invalid in six of its eight parts, and a new Writing paper would
        // ask task 1.1 for IELTS's 150 words instead of about 50.
        wordTarget:
          skill === "writing"
            ? (section.writingTasks?.[index]?.wordsMin ?? (index === 0 ? 150 : 250))
            : null,
        prepSeconds:
          skill === "speaking"
            ? (section.speakingParts?.[index]?.prepSeconds ?? 60)
            : null,
        speakSeconds:
          skill === "speaking"
            ? (section.speakingParts?.[index]?.speakSeconds ?? 120)
            : null,
      })),
    },
  };
}

/** Adds one section on its own, for when only that section is missing. */
export async function createPaper(formData: FormData) {
  await requireSuperAdmin();
  const exam = String(formData.get("exam") ?? "multilevel");
  const skill = String(formData.get("skill") ?? "reading");
  if (!isExamId(exam) || !isSkillId(skill)) {
    throw new Error(`Cannot create a ${exam} ${skill} paper.`);
  }

  const spec = specFor(exam);
  const section = shapeOf(spec, skill);
  const prefix = SLUG_PREFIX[exam];

  const count = await prisma.paper.count({
    where: { skill: SKILL_TO_DB[skill], exam: EXAM_TO_DB[exam] },
  });
  const n = count + 1;

  const paper = await prisma.paper.create({
    data: blankPaper(
      exam,
      skill,
      `${prefix}-${skill}-paper-${n}`,
      `${spec.name} ${section.name} Paper ${n}`,
    ),
  });

  refresh();
  redirect(`/admin/papers/${paper.id}`);
}

export async function updatePaper(formData: FormData) {
  await requireSuperAdmin();
  const id = String(formData.get("id"));
  const minutes = Number(formData.get("minutes"));
  // Only what was sent, the same rule updatePart follows: the title box and
  // the settings popover are two forms over one row, and a form that wrote
  // every column would blank whatever the other one owns.
  const text = (name: string) =>
    formData.has(name) ? { [name]: String(formData.get(name) ?? "").trim() } : {};

  await prisma.paper.update({
    where: { id },
    data: {
      ...text("title"),
      ...text("slug"),
      ...text("summary"),
      // Empty means "no name of its own": mockNameOf then reads the title
      // up to the dash, which is what every older paper does.
      ...(formData.has("mockName")
        ? { mockName: String(formData.get("mockName") ?? "").trim() || null }
        : {}),
      ...(formData.has("minutes")
        ? { seconds: Number.isFinite(minutes) && minutes > 0 ? minutes * 60 : 3600 }
        : {}),
    },
  });

  refresh(id);
}

/**
 * Offer this paper as the free sample for its section, or stop.
 *
 * One per section rather than one in total: a sample that shows only
 * Reading tells somebody nothing about what Speaking will ask of them.
 * Turning one on turns off any other sample of the same skill, in one
 * transaction, so a section never has two.
 */
export async function setFreeSample(formData: FormData) {
  await requireSuperAdmin();
  const id = String(formData.get("id"));
  const on = String(formData.get("on")) === "true";
  if (on) await refuseIfArchived(id, "offered as the free sample");

  const paper = await prisma.paper.findUnique({ where: { id }, select: { skill: true } });
  if (!paper) throw new Error("No such paper.");

  await prisma.$transaction(async (tx) => {
    if (on) {
      await tx.paper.updateMany({
        where: { freeSample: true, skill: paper.skill, NOT: { id } },
        data: { freeSample: false },
      });
    }
    await tx.paper.update({ where: { id }, data: { freeSample: on } });
  });

  refresh(id);
  revalidatePath("/sample");
  revalidatePath("/tests");
  revalidatePath("/");
}

/** Put a paper in front of the teachers, or take it back. Drafts included. */
export async function setForReview(formData: FormData) {
  await requireSuperAdmin();
  const id = String(formData.get("id"));
  const on = String(formData.get("on")) === "true";
  if (on) await refuseIfArchived(id, "sent for review");
  await prisma.paper.update({ where: { id }, data: { forReview: on } });
  refresh(id);
  revalidatePath("/teach");
}

/**
 * An archived paper is out of use, and the four flags that would put it
 * back in front of somebody are refused while it is.
 */
async function refuseIfArchived(id: string, what: string): Promise<void> {
  const paper = await prisma.paper.findUnique({ where: { id }, select: { archived: true } });
  if (paper?.archived) throw new Error(`This paper is archived, so it cannot be ${what}. Unarchive it first.`);
}

/**
 * Put papers out of the way, or bring them back.
 *
 * Archiving clears published, in use, free sample and for review in the
 * same write: an archived paper that is still live is a contradiction,
 * and leaving the flags set would mean unarchiving silently republished
 * it. Nothing is deleted — a paper somebody has sat has marks attributed
 * to it, which is why the library hides rather than removes.
 */
export async function archivePapers(ids: string[], archived: boolean): Promise<void> {
  const staff = await requireSuperAdmin();
  if (ids.length === 0) return;

  const papers = await prisma.paper.findMany({
    where: { id: { in: ids } },
    select: { id: true, title: true, published: true, inUse: true, freeSample: true, forReview: true },
  });

  await prisma.$transaction(async (tx) => {
    for (const paper of papers) {
      await tx.paper.update({
        where: { id: paper.id },
        data: archived
          ? { archived: true, published: false, inUse: false, freeSample: false, forReview: false }
          : { archived: false },
      });
      await record(
        {
          userId: staff.id,
          action: archived ? "paper.archive" : "paper.unarchive",
          entity: "Paper",
          entityId: paper.id,
          before: { title: paper.title, published: paper.published, inUse: paper.inUse },
          after: { archived },
        },
        tx,
      );
    }
  });

  refresh();
  revalidatePath("/tests");
  revalidatePath("/sample");
}

/** Publishing is refused while the paper still has errors. */
export async function setPublished(formData: FormData) {
  await requireSuperAdmin();
  const id = String(formData.get("id"));
  const publish = String(formData.get("publish")) === "true";

  if (publish) {
    await refuseIfArchived(id, "published");
    const found = await getPaperForEdit(id);
    // Every error blocks, NO_AUDIO included. The import lets a Listening
    // paper be stored without its recordings so the script can be
    // written and reviewed first; this is the gate that means a
    // candidate never meets one with nothing to listen to.
    if (!found || hasErrors(found.problems)) {
      redirect(`/admin/papers/${id}?blocked=1`);
    }
  }

  await prisma.paper.update({ where: { id }, data: { published: publish } });
  refresh(id);
}

export async function deletePaper(formData: FormData) {
  await requireSuperAdmin();
  const id = String(formData.get("id"));

  // A paper somebody has sat is evidence. Deleting it would take the
  // questions out from under scores that were given for them, so it can be
  // unpublished and never removed.
  const sat = await prisma.sittingSection.count({ where: { paperId: id } });
  if (sat > 0) {
    throw new Error(
      `${sat} sitting${sat > 1 ? "s have" : " has"} used this paper, so it cannot be deleted. Unpublish it instead.`,
    );
  }
  const paper = await prisma.paper.findUnique({ where: { id }, select: { published: true } });
  if (paper?.published) {
    throw new Error("A live paper cannot be deleted. Unpublish it first.");
  }

  await prisma.paper.delete({ where: { id } });
  refresh();
  redirect("/admin/papers");
}

/**
 * Takes a paper off the site.
 *
 * Allowed while the paper is In use — the operator may simply want to fix a
 * word — but refused while somebody is actually sitting it, because the
 * questions would change under them mid-exam. Scores already given are not
 * touched: unpublishing is not re-marking.
 */
export async function unpublishPaper(formData: FormData) {
  const staff = await requireSuperAdmin();
  const id = String(formData.get("id"));

  const paper = await prisma.paper.findUnique({
    where: { id },
    select: { id: true, title: true, published: true, inUse: true },
  });
  if (!paper) throw new Error("No such paper.");
  if (!paper.published) return;

  // Only a section whose clock is still running counts as someone sitting.
  // A section left half-done is IN_PROGRESS for ever - nothing hands in an
  // abandoned sitting - and counting those would mean one walked-away
  // candidate kept a paper published for good.
  const open = await prisma.sittingSection.findMany({
    where: { paperId: id, state: "IN_PROGRESS" },
    select: { skill: true, startedAt: true },
  });
  const now = Date.now();
  const running = open.filter((s) => {
    if (!s.startedAt) return true; // Begun but not yet stamped.
    const skill = SKILL_FROM_DB[s.skill];
    return now - s.startedAt.getTime() < (limitSeconds(skill) + UNPUBLISH_GRACE_SECONDS) * 1000;
  });
  if (running.length > 0) {
    throw new Error(
      "Someone is sitting this paper right now. Unpublish after they finish.",
    );
  }

  await prisma.$transaction(async (tx) => {
    // In use goes with it. A paper that is not published cannot be handed
    // to a candidate, so leaving the flag set would be a lie.
    await tx.paper.update({
      where: { id },
      data: { published: false, inUse: false },
    });
    await record(
      {
        userId: staff.id,
        action: "paper.unpublish",
        entity: "Paper",
        entityId: id,
        before: { published: true, inUse: paper.inUse },
        after: { published: false, inUse: false, title: paper.title },
      },
      tx,
    );
  });
  refresh(id);
}

/** Makes this the paper a new sitting of its section is given. */
export async function markPaperInUse(formData: FormData) {
  const staff = await requireSuperAdmin();
  const id = String(formData.get("id"));
  await refuseIfArchived(id, "put in use");
  const { setPaperInUse } = await import("@/lib/centre/papers");
  await setPaperInUse(id, staff.id);
  refresh(id);
}

/* ------------------------------------------------------------------ part -- */

export async function updatePart(formData: FormData) {
  await requireSuperAdmin();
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

  /**
   * A list typed one point per line.
   *
   * The paper format writes FOR and AGAINST one per line too, so what is
   * typed here is what a round trip through the text format produces.
   */
  const points = (name: string) => {
    if (!formData.has(name)) return {};
    const lines = String(formData.get(name) ?? "")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line !== "");
    return { [name]: lines };
  };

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
      // Only what was sent. A builder that saves one field at a time must not
      // blank the others with a copy read before the last keystroke.
      ...(formData.has("instruction")
        ? { instruction: String(formData.get("instruction") ?? "").trim() }
        : {}),
      ...(formData.has("title")
        ? { title: String(formData.get("title") ?? "").trim() }
        : {}),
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
      ...text("script"),
      ...points("argumentFor"),
      ...points("argumentAgainst"),
    },
  });

  refresh(paperId);
  revalidatePath(`/admin/papers/${paperId}/parts/${id}`);
}

/**
 * Points a part at an uploaded file, or clears it.
 *
 * Separate from updatePart because attaching a recording happens on its own,
 * from the uploader, and must not carry a stale copy of every other field
 * along with it.
 */
export async function attachFile(formData: FormData) {
  await requireSuperAdmin();
  const partId = String(formData.get("partId"));
  const field = String(formData.get("field"));
  const value = String(formData.get("value") ?? "").trim();

  if (field !== "audioId" && field !== "imageId") {
    throw new Error(`Cannot attach a file to "${field}".`);
  }

  await prisma.part.update({
    where: { id: partId },
    data: { [field]: value === "" ? null : value },
  });

  refresh(String(formData.get("paperId")));
  revalidatePath(`/admin/papers/${formData.get("paperId")}/parts/${partId}`);
}

/**
 * Puts an uploaded picture in one of a speaking part's slots, or clears it.
 *
 * Slots rather than a list that grows: the exam fixes how many pictures a
 * part shows, so the screen shows that many boxes and each one is filled
 * or empty. A list with Add and Remove would let somebody build a part
 * the exam does not have.
 */
export async function attachSpeakingImage(formData: FormData) {
  await requireSuperAdmin();
  const partId = String(formData.get("partId"));
  const paperId = String(formData.get("paperId"));
  const slot = Number(formData.get("slot"));
  const value = String(formData.get("value") ?? "").trim();

  const part = await prisma.part.findUnique({
    where: { id: partId },
    select: { speakingImageIds: true },
  });
  if (!part) throw new Error("No such part.");
  if (!Number.isInteger(slot) || slot < 0 || slot > 8) {
    throw new Error("That is not a picture slot.");
  }

  // Grown to reach the slot, so filling slot 2 before slot 1 does not
  // silently drop it, and trailing empties are trimmed off the end.
  const ids = [...part.speakingImageIds];
  while (ids.length <= slot) ids.push("");
  ids[slot] = value;
  while (ids.length > 0 && ids[ids.length - 1] === "") ids.pop();

  await prisma.part.update({ where: { id: partId }, data: { speakingImageIds: ids } });

  refresh(paperId);
  revalidatePath(`/admin/papers/${paperId}/parts/${partId}`);
}

/* ------------------------------------------------------------- paragraph -- */

export async function addParagraph(formData: FormData) {
  await requireSuperAdmin();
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
  await requireSuperAdmin();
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
  await requireSuperAdmin();
  const id = String(formData.get("id"));
  await prisma.paragraph.delete({ where: { id } });
  revalidatePath(`/admin/papers/${formData.get("paperId")}/parts/${formData.get("partId")}`);
  refresh(String(formData.get("paperId")));
}

/* ---------------------------------------------------------------- option -- */

export async function addOption(formData: FormData) {
  await requireSuperAdmin();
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
  await requireSuperAdmin();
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
  await requireSuperAdmin();
  const id = String(formData.get("id"));
  await prisma.matchOption.delete({ where: { id } });
  revalidatePath(`/admin/papers/${formData.get("paperId")}/parts/${formData.get("partId")}`);
  refresh(String(formData.get("paperId")));
}

/* --------------------------------------------------------------- question -- */

export async function addQuestion(formData: FormData) {
  await requireSuperAdmin();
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
  await requireSuperAdmin();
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

/**
 * Writes only the fields present in the form, leaving every other column as
 * it is.
 *
 * `updateQuestion` rewrites every field its kind uses, which is right for a
 * form that shows them all at once. The on-page builder saves one field at a
 * time, so sending the whole question means sending a copy that was read
 * before the last edit — and clicking a radio button would quietly undo the
 * sentence you had just typed. Patch what changed, nothing else.
 */
export async function patchQuestion(formData: FormData) {
  await requireSuperAdmin();
  const id = String(formData.get("id"));
  const data: Record<string, unknown> = {};

  const text = (name: string) => {
    if (formData.has(name)) data[name] = String(formData.get(name) ?? "").trim();
  };
  const nullable = (name: string) => {
    if (formData.has(name)) {
      data[name] = String(formData.get(name) ?? "").trim() || null;
    }
  };

  text("prompt");
  text("label");
  nullable("sentence");

  if (formData.has("number")) {
    const n = Number(formData.get("number"));
    if (Number.isInteger(n) && n > 0) data.number = n;
  }
  if (formData.has("answerIndex")) {
    const i = Number(formData.get("answerIndex"));
    if (Number.isInteger(i) && i >= 0) data.answerIndex = i;
  }
  if (formData.has("answerTf")) {
    const tf = String(formData.get("answerTf"));
    data.answerTf = tf === "FALSE_" || tf === "NO_INFO" ? tf : "TRUE_";
  }
  if (formData.has("maxWords")) {
    const n = Number(formData.get("maxWords"));
    data.maxWords = Number.isInteger(n) && n > 0 ? n : null;
  }
  if (formData.has("answerLetter")) {
    data.answerLetter = String(formData.get("answerLetter") ?? "").trim() || null;
  }
  if (formData.has("accepted")) {
    data.accepted = String(formData.get("accepted") ?? "")
      .split("/")
      .map((a) => a.trim())
      .filter((a) => a !== "");
  }

  // One choice at a time, read back onto the stored array so the other three
  // are never blanked by editing option B.
  const slot = formData.get("choiceIndex");
  if (slot !== null) {
    const index = Number(slot);
    const current = await prisma.question.findUnique({
      where: { id },
      select: { choices: true },
    });
    const choices = [...(current?.choices ?? [])];
    while (choices.length < 4) choices.push("");
    if (Number.isInteger(index) && index >= 0 && index < 4) {
      choices[index] = String(formData.get("choiceText") ?? "").trim();
    }
    // Trailing blanks are not options; a three-option question is legal.
    while (choices.length > 0 && choices[choices.length - 1] === "") choices.pop();
    data.choices = choices;
  }

  if (Object.keys(data).length > 0) {
    await prisma.question.update({ where: { id }, data });
  }
  refresh(String(formData.get("paperId")));
}

export async function deleteQuestion(formData: FormData) {
  await requireSuperAdmin();
  const id = String(formData.get("id"));
  await prisma.question.delete({ where: { id } });
  revalidatePath(`/admin/papers/${formData.get("paperId")}/parts/${formData.get("partId")}`);
  refresh(String(formData.get("paperId")));
}

export async function updateGroup(formData: FormData) {
  await requireSuperAdmin();
  const id = String(formData.get("id"));
  await prisma.group.update({
    where: { id },
    data: { instruction: String(formData.get("instruction") ?? "").trim() },
  });
  revalidatePath(`/admin/papers/${formData.get("paperId")}/parts/${formData.get("partId")}`);
}

export async function addGroup(formData: FormData) {
  await requireSuperAdmin();
  const partId = String(formData.get("partId"));
  const count = await prisma.group.count({ where: { partId } });
  await prisma.group.create({ data: { partId, instruction: "", order: count } });
  revalidatePath(`/admin/papers/${formData.get("paperId")}/parts/${partId}`);
}

/**
 * Removes an uploaded file. Refuses while a paper still points at it —
 * deleting the recording out from under a published Listening paper would
 * leave a candidate with a player that plays nothing.
 */
export async function deleteMediaFile(
  id: string,
): Promise<{ error: string } | { ok: true }> {
  await requireSuperAdmin();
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

  return { ok: true };
}
