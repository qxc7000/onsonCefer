import { isAudioId, isImageId } from "../media-id";
import {
  type ExamSpec,
  type Section,
  shapeOf,
  specFor,
  supportsViews,
  wordGuidance,
} from "./spec";
import {
  type ReadingPaper,
  type ReadingPart,
  questionsOfPart,
  questionsOfPaper,
} from "./types";

export type Problem = {
  /** Errors block publishing. Warnings are worth a look but allowed. */
  level: "error" | "warning";
  /** Where it is, e.g. "Part 1 · question 3". */
  where: string;
  message: string;
  /**
   * A stable name for the kinds of problem something else needs to
   * recognise, rather than matching on the message. Only set where
   * something does.
   */
  code?: ProblemCode;
};

/**
 * NO_AUDIO is the one error a paper is allowed to be stored with.
 *
 * A Listening paper is written long before the recordings are made, and
 * the teachers review its script in the meantime. Refusing to store it
 * would mean the paper could not exist until the audio did. Publishing
 * still refuses — see setPublished — so no candidate can ever meet a
 * Listening paper with nothing to listen to.
 */
export type ProblemCode = "NO_AUDIO";

// How many parts and questions a paper must have now comes from the exam's
// spec — multilevel is 5 and 35, IELTS Academic is 3 and 40.

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Every `{n}` marker found in a part's paragraphs. */
function passageMarkers(part: ReadingPart): number[] {
  return part.passage.paragraphs.flatMap((paragraph) =>
    [...paragraph.text.matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1])),
  );
}

function validatePart(
  part: ReadingPart,
  problems: Problem[],
  spec: ExamSpec,
  section: Section,
  sample: boolean,
): void {
  const at = (extra?: string) =>
    extra ? `Part ${part.part} · ${extra}` : `Part ${part.part}`;
  const questions = questionsOfPart(part);

  if (part.instruction.trim() === "") {
    problems.push({ level: "error", where: at(), message: "No instruction." });
  }
  if (part.passage.title.trim() === "") {
    problems.push({ level: "error", where: at(), message: "No passage title." });
  }
  // Listening often prints nothing but its questions — Part 1 of the official
  // paper is a page of options and no text at all — so an empty part is only
  // wrong for the sections where the candidate reads something.
  if (part.passage.paragraphs.length === 0 && section.id !== "listening") {
    problems.push({
      level: "error",
      where: at(),
      message: section.questions === 0 ? "No task text." : "No passage text.",
    });
  }
  // Only the marked-by-counting sections have questions, and they must.
  if (questions.length === 0 && section.questions > 0) {
    problems.push({ level: "error", where: at(), message: "No questions." });
  }
  if (questions.length > 0 && section.questions === 0) {
    problems.push({
      level: "error",
      where: at(),
      message: `${section.name} is marked on what the candidate produces, so a part cannot carry questions.`,
    });
  }

  validatePartMedia(part, problems, at, section, sample);

  // --- gaps written into the passage ---------------------------------------
  const markers = passageMarkers(part);
  const inlineGaps = questions
    .filter((q) => q.kind === "gap" && !q.sentence)
    .map((q) => q.number);

  for (const marker of markers) {
    if (!inlineGaps.includes(marker)) {
      problems.push({
        level: "error",
        where: at(),
        message: `The passage has a gap {${marker}} with no question ${marker} behind it.`,
      });
    }
  }
  for (const number of inlineGaps) {
    if (!markers.includes(number)) {
      problems.push({
        level: "error",
        where: at(`question ${number}`),
        message: `Expects to sit inside the passage, but the passage has no {${number}}.`,
      });
    }
  }
  if (new Set(markers).size !== markers.length) {
    problems.push({
      level: "error",
      where: at(),
      message: "The same gap number appears twice in the passage.",
    });
  }

  // --- the lettered list ----------------------------------------------------
  const matchQuestions = questions.filter((q) => q.kind === "match");
  const letters = (part.options ?? []).map((o) => o.letter);

  if (matchQuestions.length > 0) {
    if (letters.length === 0) {
      problems.push({
        level: "error",
        where: at(),
        message: "Has matching questions but no list to choose from.",
      });
    } else if (letters.length <= matchQuestions.length) {
      problems.push({
        level: "error",
        where: at(),
        message: `${letters.length} options for ${matchQuestions.length} questions — the paper always supplies spare options.`,
      });
    }

    const used = new Map<string, number[]>();
    for (const question of matchQuestions) {
      if (question.kind !== "match") continue;
      used.set(question.answer, [
        ...(used.get(question.answer) ?? []),
        question.number,
      ]);
    }
    for (const [letter, owners] of used) {
      if (owners.length > 1) {
        problems.push({
          level: "error",
          where: at(),
          message: `Option ${letter} is the answer to questions ${owners.join(" and ")} — each may be used only once.`,
        });
      }
    }
  } else if (letters.length > 0) {
    problems.push({
      level: "warning",
      where: at(),
      message: "Has a lettered list but no questions using it.",
    });
  }

  // --- per question ---------------------------------------------------------
  for (const question of questions) {
    const where = at(`question ${question.number}`);

    switch (question.kind) {
      case "choice": {
        if (question.prompt.trim() === "") {
          problems.push({ level: "error", where, message: "No prompt." });
        }
        if (question.options.length < 2) {
          problems.push({ level: "error", where, message: "Fewer than two options." });
        }
        if (question.options.some((o) => o.trim() === "")) {
          problems.push({ level: "error", where, message: "An option is empty." });
        }
        if (new Set(question.options).size !== question.options.length) {
          problems.push({ level: "error", where, message: "Two options are identical." });
        }
        if (question.answer < 0 || question.answer >= question.options.length) {
          problems.push({
            level: "error",
            where,
            message: "The correct answer does not point at one of the options.",
          });
        }
        break;
      }

      case "trueFalse": {
        if (question.prompt.trim() === "") {
          problems.push({ level: "error", where, message: "No statement." });
        }
        if (question.variant === "views" && !supportsViews(spec)) {
          problems.push({
            level: "error",
            where,
            message: `${spec.name} has no Yes/No/Not Given variant — use TF rather than YN.`,
          });
        }
        break;
      }

      case "match": {
        if (question.label.trim() === "") {
          problems.push({ level: "error", where, message: "No label." });
        }
        if (!letters.includes(question.answer)) {
          problems.push({
            level: "error",
            where,
            message: `Answer "${question.answer}" is not one of the options in this part.`,
          });
        }
        break;
      }

      case "gap": {
        if (question.accepted.length === 0 || question.accepted.every((a) => a.trim() === "")) {
          problems.push({ level: "error", where, message: "No accepted answer." });
          break;
        }

        if (question.maxWords !== undefined) {
          const tooLong = question.accepted.filter(
            (a) => a.trim().split(/\s+/).filter((w) => w !== "").length > question.maxWords!,
          );
          if (tooLong.length > 0) {
            problems.push({
              level: "error",
              where,
              message: `"${tooLong[0]}" is longer than the ${question.maxWords}-word limit, so it could never be marked right.`,
            });
          }
        }

        if (question.sentence) {
          if (!question.sentence.includes(`{${question.number}}`)) {
            problems.push({
              level: "error",
              where,
              message: `The sentence has no {${question.number}} to mark where the gap goes.`,
            });
          }
        } else if (section.id === "reading") {
          /*
           * Reading Part 1's task rule, and the one worth guarding hardest:
           * the instruction promises the answer is a word taken from elsewhere
           * in the text. If it is not, the question is unanswerable as set.
           *
           * Listening's gaps look identical but are the opposite case — the
           * answer comes from the recording, and printing it in the notes
           * would give it away. So this applies to Reading only.
           */
          const body = part.passage.paragraphs
            .map((p) => p.text)
            .join(" ")
            .replace(/\{\d+\}/g, " ");
          const found = question.accepted.some((accepted) =>
            new RegExp(`\\b${escapeRegExp(accepted.trim())}\\b`, "i").test(body),
          );
          if (!found) {
            problems.push({
              level: "error",
              where,
              message: `"${question.accepted[0]}" does not appear anywhere else in the passage, but the instruction says the answer must.`,
            });
          }
        }
        break;
      }
    }
  }
}

/** "a Multilevel" but "an IELTS" — the message is read by the author. */
function article(name: string): string {
  return /^[AEIOU]/i.test(name) ? "an" : "a";
}

/** Every rule the exam's Reading format imposes, checked at once. */
export function validateReadingPaper(paper: ReadingPaper): Problem[] {
  const spec: ExamSpec = specFor(paper.exam);
  const section = shapeOf(spec, paper.skill);
  const which = `${article(spec.name)} ${spec.name} ${section.name}`;
  const problems: Problem[] = [];

  if (paper.title.trim() === "") {
    problems.push({ level: "error", where: "Paper", message: "No title." });
  }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(paper.slug)) {
    problems.push({
      level: "error",
      where: "Paper",
      message: "The web address may only use lowercase letters, numbers and hyphens.",
    });
  }
  if (paper.summary.trim() === "") {
    problems.push({ level: "warning", where: "Paper", message: "No summary for the list of papers." });
  }
  if (paper.seconds <= 0) {
    problems.push({ level: "error", where: "Paper", message: "No time limit." });
  }

  /*
   * A free sample is one short part, not a paper. The counts the exam
   * fixes are the one thing that cannot apply to it; everything else
   * below still does, so its questions, answers and ids are held to
   * exactly the standard a real paper's are.
   */
  if (!paper.sample && paper.parts.length !== section.parts) {
    problems.push({
      level: "error",
      where: "Paper",
      message: `${paper.parts.length} parts — ${which} paper has ${section.parts}.`,
    });
  }

  const partNumbers = paper.parts.map((p) => p.part);
  if (new Set(partNumbers).size !== partNumbers.length) {
    problems.push({ level: "error", where: "Paper", message: "Two parts share a number." });
  }

  const questions = questionsOfPaper(paper);
  if (!paper.sample && questions.length !== section.questions) {
    problems.push({
      level: "error",
      where: "Paper",
      message:
        section.questions === 0
          ? `${questions.length} questions — ${which} paper is marked on what the candidate produces and has none.`
          : `${questions.length} questions — ${which} paper has ${section.questions}.`,
    });
  }

  const numbers = questions.map((q) => q.number);
  const duplicates = numbers.filter((n, i) => numbers.indexOf(n) !== i);
  if (duplicates.length > 0) {
    problems.push({
      level: "error",
      where: "Paper",
      message: `Question ${[...new Set(duplicates)].join(", ")} appears more than once.`,
    });
  }
  for (let i = 1; i < numbers.length; i++) {
    if (numbers[i] !== numbers[i - 1] + 1) {
      problems.push({
        level: "error",
        where: "Paper",
        message: `Numbering jumps from ${numbers[i - 1]} to ${numbers[i]} — questions run straight through the paper.`,
      });
      break;
    }
  }
  if (numbers.length > 0 && numbers[0] !== 1) {
    problems.push({
      level: "error",
      where: "Paper",
      message: `Numbering starts at ${numbers[0]} rather than 1.`,
    });
  }

  for (const part of paper.parts) validatePart(part, problems, spec, section, paper.sample === true);

  return problems;
}

/**
 * The per-skill blocks on a part: Listening needs its recording, Writing its
 * word target, Speaking its timings — and a part must not carry another
 * section's fields, which is how a paper pasted under the wrong SKILL shows up.
 */
function validatePartMedia(
  part: ReadingPart,
  problems: Problem[],
  at: (extra?: string) => string,
  section: Section,
  sample: boolean,
): void {
  const wrong = (field: string) =>
    problems.push({
      level: "error",
      where: at(),
      message: `${field} belongs to a different section — this is ${article(section.name)} ${section.name} paper.`,
    });

  if (section.id !== "listening" && part.audio) wrong("AUDIO");
  if (section.id !== "writing" && part.writing) wrong("WORDS");
  if (section.id !== "speaking" && part.speaking) wrong("PREP/SPEAK");

  switch (section.id) {
    case "listening":
      if (!part.audio) {
        problems.push({
          level: "error",
          code: "NO_AUDIO",
          where: at(),
          message: "No recording. Add one at the top of this part.",
        });
      } else if (!isAudioId(part.audio.id)) {
        problems.push({
          level: "error",
          where: at(),
          message: `"${part.audio.id}" is not an audio file id.`,
        });
      } else if (part.audio.seconds === undefined) {
        problems.push({
          level: "warning",
          where: at(),
          message: "The recording's length is unknown, so the candidate cannot be shown one.",
        });
      }
      break;

    case "writing":
      if (!part.writing) {
        problems.push({
          level: "error",
          where: at(),
          message: "No word count. Set WORDS to what the task asks for.",
        });
      } else {
        // Where the exam publishes its tasks, the target is checked against
        // the one this part sets. The multilevel task 1.1 asks for about 50
        // words, so a flat "under 20 looks wrong" would miss it and a flat
        // "150 or 250" would be IELTS's answer to a different exam.
        const task = section.writingTasks?.[part.part - 1];
        if (task) {
          const target = part.writing.wordTarget;
          if (target < task.wordsMin || target > task.wordsMax) {
            problems.push({
              level: "error",
              where: at(),
              message: `WORDS is ${target}, but task ${task.task} asks for ${wordGuidance(task)}.`,
            });
          }
        } else if (part.writing.wordTarget < 20) {
          problems.push({
            level: "warning",
            where: at(),
            message: `A target of ${part.writing.wordTarget} words looks wrong — the real tasks ask for 150 or 250.`,
          });
        }
        if (part.writing.imageId && !isImageId(part.writing.imageId)) {
          problems.push({
            level: "error",
            where: at(),
            message: `"${part.writing.imageId}" is not an image file id.`,
          });
        }
      }
      break;

    case "speaking":
      if (!part.speaking) {
        problems.push({
          level: "error",
          where: at(),
          message: "No timings. Set SPEAK to how long they talk for, and PREP to their thinking time.",
        });
      } else if (part.speaking.speakSeconds <= 0) {
        problems.push({
          level: "error",
          where: at(),
          message: "SPEAK must be more than zero — there is nothing to record otherwise.",
        });
      } else {
        validateSpeakingPart(part, problems, at, section, sample);
      }
      break;

    case "reading":
      break;
  }
}

/**
 * A Speaking part against the shape its exam publishes: the time it allows,
 * how many pictures it shows, and whether it argues a motion rather than
 * answering a question. An exam that publishes no per-part shape — IELTS —
 * is only checked for ids that are actually ids.
 */
function validateSpeakingPart(
  part: ReadingPart,
  problems: Problem[],
  at: (extra?: string) => string,
  section: Section,
  sample: boolean,
): void {
  const task = part.speaking;
  if (!task) return;

  const pictures = task.imageIds ?? [];
  for (const id of pictures) {
    if (!isImageId(id)) {
      problems.push({
        level: "error",
        where: at(),
        message: `"${id}" is not an image file id.`,
      });
    }
  }

  if (task.argument) {
    if (task.argument.for.length === 0 || task.argument.against.length === 0) {
      problems.push({
        level: "error",
        where: at(),
        message: "An argument needs points on both sides — add FOR and AGAINST lines.",
      });
    }
  }

  const shape = sample ? undefined : section.speakingParts?.find((p) => p.part === part.part);
  if (!shape) return;

  if (task.prepSeconds !== shape.prepSeconds) {
    problems.push({
      level: "error",
      where: at(),
      message: `PREP is ${task.prepSeconds}s, but part ${shape.part} of the exam allows ${shape.prepSeconds}s.`,
    });
  }
  if (task.speakSeconds !== shape.speakSeconds) {
    problems.push({
      level: "error",
      where: at(),
      message: `SPEAK is ${task.speakSeconds}s, but part ${shape.part} of the exam allows ${shape.speakSeconds}s.`,
    });
  }
  if (pictures.length !== shape.images) {
    problems.push({
      level: "error",
      where: at(),
      message:
        shape.images === 0
          ? `Part ${shape.part} shows no pictures, but ${pictures.length} ${pictures.length === 1 ? "is" : "are"} set.`
          : `Part ${shape.part} shows ${shape.images} ${shape.images === 1 ? "picture" : "pictures"}, but ${pictures.length} ${pictures.length === 1 ? "is" : "are"} set.`,
    });
  }
  if (shape.argument && !task.argument) {
    problems.push({
      level: "error",
      where: at(),
      message: `Part ${shape.part} argues a motion. Add the FOR and AGAINST lines it is argued from.`,
    });
  }
  if (!shape.argument && task.argument) {
    problems.push({
      level: "error",
      where: at(),
      message: `Part ${shape.part} asks a question rather than arguing a motion, so it takes no FOR or AGAINST lines.`,
    });
  }
}

export function hasErrors(problems: Problem[]): boolean {
  return problems.some((p) => p.level === "error");
}
