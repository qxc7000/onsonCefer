import { isAudioId, isImageId } from "../media-id";
import { type ExamId, type SkillId, isExamId, isSkillId } from "./spec";
import type {
  MatchOption,
  Paragraph,
  Question,
  QuestionGroup,
  ReadingPaper,
  ReadingPart,
} from "./types";

/**
 * Parses a whole Reading paper from one block of plain text.
 *
 * Entering a paper through forms meant roughly 180 fields. The content always
 * exists as text first — written, drafted, or adapted — so the fast path is to
 * paste it. This is the grammar:
 *
 *   TITLE    Reading Paper 2
 *   MOCK     Mock 1
 *   SLUG     reading-paper-2
 *   SUMMARY  Leaves · a noticeboard · the bicycle
 *   MINUTES  60
 *
 *   === PART 1
 *   INSTRUCTION  Read the text. Fill in each gap with ONE word.
 *   TITLE        THE COLOUR BENEATH THE GREEN
 *
 *   For most of the year a maple leaf is green... this green {1} in a leaf...
 *
 *   A second paragraph, separated by a blank line.
 *
 *   QUESTIONS
 *   1 GAP
 *   = pigment
 *
 *   === PART 3
 *   INSTRUCTION  Choose the correct heading for each paragraph.
 *   TITLE        BORROWING THE DRILL
 *   OPTIONS-TITLE List of headings:
 *   OPTIONS
 *   A More than money saved
 *   B A quieter way to shop
 *
 *   I | What the shelves hold instead is objects...
 *   II | Places like it are not quite as new as they look...
 *
 *   QUESTIONS
 *   15 MATCH Paragraph I
 *   = E
 *
 * Question forms, each followed by its answer:
 *
 *   21 CHOICE The Laufmaschine differed in that it …
 *   - had wheels of unequal size.
 *   * had no pedals.              <- the star marks the correct option
 *
 *   25 TF The author's grandfather did this for a living.
 *   = FALSE                        <- TRUE | FALSE | NI
 *
 *   26 YN The writer believes the change was overdue.
 *   = NO                           <- Yes/No/Not Given wording, for statements
 *                                     about what the writer thinks (IELTS)
 *
 *   30 GAP The trip measured about {30} kilometres.
 *   = 70900 / 70,900               <- alternatives separated by /
 *
 *   1 GAP                          <- no sentence: the gap is {1} in the passage
 *   = pigment
 *
 * Other directives: INTRO (lead-in above the passage), LAYOUT texts (each
 * paragraph in its own box), GROUP (starts a new instruction group inside
 * QUESTIONS), MAXWORDS n (the paper's "NO MORE THAN n WORDS" limit, applied to
 * every gap in the group), and `7 | text` to label a paragraph.
 *
 * SKILL in the header says which section the paper belongs to — reading (the
 * default), listening, writing or speaking. The other three use the same
 * grammar, plus one directive each inside a part:
 *
 *   SKILL listening
 *   === PART 1
 *   AUDIO    a1b2c3d4.mp3        <- a file id from Audio and images in the panel
 *   SECONDS  412                 <- its length, optional
 *
 *   SKILL writing
 *   === PART 1
 *   WORDS    150                 <- what the task asks for
 *   IMAGE    e5f6a7b8.png        <- a chart the task refers to, optional
 *
 *   SKILL speaking
 *   === PART 2
 *   PREP     60                  <- thinking time, in seconds
 *   SPEAK    120                 <- how long they talk for
 *
 * Writing and Speaking parts have a TITLE and body text like any other part —
 * the body is the task itself — and simply no QUESTIONS section.
 */

export type ParseProblem = { line: number; message: string };

export type ParseResult = {
  paper: ReadingPaper | null;
  problems: ParseProblem[];
};

type Line = { n: number; raw: string; text: string };

/** `KEY rest` where KEY is one of the known directives. */
function directive(text: string): { key: string; value: string } | null {
  const match = /^([A-Z][A-Z-]*)(?:\s+(.*))?$/.exec(text);
  if (!match) return null;
  return { key: match[1], value: (match[2] ?? "").trim() };
}

const PART_HEADER = /^={2,}\s*PART\s+(\d+)\s*$/i;

export function parseReadingPaper(source: string): ParseResult {
  const problems: ParseProblem[] = [];
  const fail = (line: number, message: string) => problems.push({ line, message });

  const lines: Line[] = source.split(/\r?\n/).map((raw, i) => ({
    n: i + 1,
    raw,
    text: raw.trim(),
  }));

  // ---- paper header -------------------------------------------------------
  const header: Record<string, string> = {};
  let i = 0;
  for (; i < lines.length; i++) {
    const line = lines[i];
    if (PART_HEADER.test(line.text)) break;
    if (line.text === "") continue;
    const d = directive(line.text);
    if (d && ["TITLE", "SLUG", "SUMMARY", "MINUTES", "EXAM", "SKILL", "SAMPLE", "MOCK"].includes(d.key)) {
      header[d.key] = d.value;
    } else {
      fail(line.n, `Expected TITLE, SLUG, SUMMARY, MINUTES, EXAM, SKILL, SAMPLE, MOCK or "=== PART 1", got "${line.text.slice(0, 40)}"`);
    }
  }

  if (!header.TITLE) fail(1, "No TITLE for the paper.");
  if (!header.SLUG) fail(1, "No SLUG (the web address) for the paper.");

  // Defaults to multilevel, which is what every paper written so far is.
  let exam: ExamId = "multilevel";
  if (header.EXAM) {
    const given = header.EXAM.trim().toLowerCase();
    if (isExamId(given)) {
      exam = given;
    } else {
      fail(1, `EXAM must be "multilevel" or "ielts-academic" — got "${header.EXAM}".`);
    }
  }

  // Defaults to reading, which is what every paper written so far is.
  let skill: SkillId = "reading";
  if (header.SKILL) {
    const given = header.SKILL.trim().toLowerCase();
    if (isSkillId(given)) {
      skill = given;
    } else {
      fail(1, `SKILL must be listening, reading, writing or speaking — got "${header.SKILL}".`);
    }
  }

  const minutes = Number(header.MINUTES ?? "60");
  if (!Number.isFinite(minutes) || minutes <= 0) {
    fail(1, `MINUTES must be a positive number, got "${header.MINUTES}"`);
  }

  // ---- split into parts ---------------------------------------------------
  const chunks: { number: number; start: number; lines: Line[] }[] = [];
  for (; i < lines.length; i++) {
    const match = PART_HEADER.exec(lines[i].text);
    if (match) {
      chunks.push({ number: Number(match[1]), start: lines[i].n, lines: [] });
    } else if (chunks.length > 0) {
      chunks[chunks.length - 1].lines.push(lines[i]);
    }
  }

  if (chunks.length === 0) {
    fail(1, 'No parts found. Each part starts with a line like "=== PART 1".');
    return { paper: null, problems };
  }

  const parts = chunks.map((chunk) => parsePart(chunk, fail));

  const paper: ReadingPaper = {
    slug: header.SLUG ?? "",
    exam,
    skill,
    // "SAMPLE yes" — anything else, or absent, means a real paper.
    ...(/^(yes|true|1)$/i.test((header.SAMPLE ?? "").trim()) ? { sample: true } : {}),
    title: header.TITLE ?? "",
    // What a student calls it. Absent on papers written before the
    // directive, where the title up to the dash stands in.
    ...(header.MOCK?.trim() ? { mockName: header.MOCK.trim() } : {}),
    summary: header.SUMMARY ?? "",
    seconds: Number.isFinite(minutes) && minutes > 0 ? minutes * 60 : 3600,
    parts,
  };

  return { paper: problems.length > 0 ? paper : paper, problems };
}

function parsePart(
  chunk: { number: number; start: number; lines: Line[] },
  fail: (line: number, message: string) => void,
): ReadingPart {
  const meta: Record<string, string> = {};
  /** Where each directive was written, so a complaint points at the right line. */
  const metaLine: Record<string, number> = {};
  const options: MatchOption[] = [];
  const paragraphs: Paragraph[] = [];
  const groups: QuestionGroup[] = [];
  /** The two lists of a speaking part that argues a motion. */
  const argumentFor: string[] = [];
  const argumentAgainst: string[] = [];

  type Mode = "head" | "options" | "passage" | "questions" | "script";
  let mode: Mode = "head";
  let buffer: string[] = [];
  /**
   * The Listening script, kept line by line.
   *
   * Unlike a passage, blank lines and line breaks are the content: a
   * script reads as speaker turns, and joining them into a paragraph
   * would destroy the one thing it is for.
   */
  const scriptLines: string[] = [];

  const flushParagraph = () => {
    const joined = buffer.join(" ").trim();
    buffer = [];
    if (joined === "") return;
    // "I | text" or "7 | text" gives the paragraph a printed label.
    // No dotAll flag needed — `joined` was built by joining lines with spaces.
    const labelled = /^([^|]{1,12})\s*\|\s*(.*)$/.exec(joined);
    if (labelled) {
      paragraphs.push({ label: labelled[1].trim(), text: labelled[2].trim() });
    } else {
      paragraphs.push({ text: joined });
    }
  };

  const currentGroup = (): QuestionGroup => {
    if (groups.length === 0) groups.push({ instruction: "", questions: [] });
    return groups[groups.length - 1];
  };

  /** The current group's "NO MORE THAN n WORDS" limit, stamped onto its gaps. */
  let maxWords: number | undefined;

  /** The question still awaiting its answer line(s). */
  let pending:
    | { line: number; number: number; kind: string; rest: string; choices: { text: string; correct: boolean }[] }
    | null = null;

  const closePending = () => {
    if (!pending) return;
    const { line, number, kind, rest, choices } = pending;
    pending = null;

    // Everything except CHOICE is completed by its "= answer" line. Reaching
    // here with one of those still pending means the answer is missing —
    // report it rather than dropping the question silently.
    if (kind !== "CHOICE") {
      fail(line, `Question ${number}: no answer. Add a line starting with "=".`);
      return;
    }

    if (kind === "CHOICE") {
      if (choices.length < 2) {
        fail(line, `Question ${number}: needs at least two options, written as "- option" with "* option" for the right one.`);
        return;
      }
      const answer = choices.findIndex((c) => c.correct);
      if (answer === -1) {
        fail(line, `Question ${number}: no option marked correct. Put * in front of the right one.`);
        return;
      }
      if (choices.filter((c) => c.correct).length > 1) {
        fail(line, `Question ${number}: more than one option marked with *.`);
        return;
      }
      currentGroup().questions.push({
        kind: "choice",
        number,
        prompt: rest,
        options: choices.map((c) => c.text),
        answer,
      } satisfies Question);
    }
  };

  /** Attaches an "= ..." answer to the pending question. */
  const applyAnswer = (line: number, value: string) => {
    if (!pending) {
      fail(line, `"= ${value}" has no question above it.`);
      return;
    }
    const { number, kind, rest } = pending;

    if (kind === "TF" || kind === "YN") {
      // Both wordings are accepted for either variant — the answer means the
      // same thing, and which labels get printed comes from the variant.
      const map: Record<string, "true" | "false" | "noInfo"> = {
        TRUE: "true",
        T: "true",
        YES: "true",
        Y: "true",
        FALSE: "false",
        F: "false",
        NO: "false",
        N: "false",
        NI: "noInfo",
        NG: "noInfo",
        NOINFO: "noInfo",
        NOTGIVEN: "noInfo",
        "NO INFORMATION": "noInfo",
        "NOT GIVEN": "noInfo",
      };
      const answer = map[value.toUpperCase()];
      if (!answer) {
        fail(
          line,
          `Question ${number}: answer must be TRUE/FALSE/NI or YES/NO/NG — got "${value}".`,
        );
      } else {
        currentGroup().questions.push({
          kind: "trueFalse",
          number,
          prompt: rest,
          answer,
          ...(kind === "YN" ? { variant: "views" as const } : {}),
        });
      }
    } else if (kind === "MATCH") {
      if (!/^[A-Z]$/.test(value.toUpperCase())) {
        fail(line, `Question ${number}: answer must be a single option letter — got "${value}".`);
      } else {
        currentGroup().questions.push({
          kind: "match",
          number,
          label: rest,
          answer: value.toUpperCase(),
        });
      }
    } else if (kind === "GAP") {
      const accepted = value.split("/").map((a) => a.trim()).filter((a) => a !== "");
      if (accepted.length === 0) {
        fail(line, `Question ${number}: no accepted answer after "=".`);
      } else {
        currentGroup().questions.push({
          kind: "gap",
          number,
          sentence: rest === "" ? undefined : rest,
          accepted,
          ...(maxWords !== undefined ? { maxWords } : {}),
        });
      }
    } else if (kind === "CHOICE") {
      fail(line, `Question ${number}: a CHOICE question marks its answer with * on an option, not with "=".`);
      return;
    }
    pending = null;
  };

  for (const line of chunk.lines) {
    const { text, n } = line;
    const n_line = n;
    const d = directive(text);

    /*
     * Inside a script, almost nothing is a directive.
     *
     * A script is speech, and speech contains lines like "FOR the first
     * time, we agree" or "AUDIO is my subject" — which the directive
     * reader would otherwise swallow as instructions. Only QUESTIONS gets
     * out of a script, because that is where the part's questions begin.
     */
    if (mode === "script") {
      if (d?.key === "QUESTIONS") {
        mode = "questions";
        continue;
      }
      scriptLines.push(text);
      continue;
    }

    // --- directives that switch mode or set metadata ---
    if (d) {
      switch (d.key) {
        case "INSTRUCTION":
        case "TITLE":
        case "INTRO":
        case "LAYOUT":
        // The per-skill ones. A part carries at most one skill's worth; which
        // skill the paper is gets checked in validate.ts, not here.
        case "AUDIO":
        case "SECONDS":
        case "WORDS":
        case "IMAGE":
        case "IMAGES":
        case "PREP":
        case "SPEAK":
          if (mode === "passage") flushParagraph();
          meta[d.key] = d.value;
          metaLine[d.key] = n_line;
          continue;
        // Repeatable, one point per line, so a long point stays readable.
        case "FOR":
        case "AGAINST":
          if (mode === "passage") flushParagraph();
          if (d.value === "") {
            fail(n_line, `${d.key} needs the point it is listing.`);
          } else if (d.key === "FOR") {
            argumentFor.push(d.value);
          } else {
            argumentAgainst.push(d.value);
          }
          continue;
        case "OPTIONS-TITLE":
          meta.OPTIONS_TITLE = d.value;
          continue;
        case "OPTIONS":
          if (mode === "passage") flushParagraph();
          mode = "options";
          continue;
        // Everything after it, until the next directive, is the script.
        case "SCRIPT":
          if (mode === "passage") flushParagraph();
          mode = "script";
          if (d.value !== "") scriptLines.push(d.value);
          continue;
        case "QUESTIONS":
          if (mode === "passage") flushParagraph();
          closePending();
          mode = "questions";
          continue;
        case "GROUP":
          closePending();
          groups.push({ instruction: d.value, questions: [] });
          maxWords = undefined;
          mode = "questions";
          continue;
        case "MAXWORDS": {
          const n = Number(d.value);
          if (!Number.isInteger(n) || n < 0) {
            fail(n_line, `MAXWORDS must be a whole number of words — got "${d.value}".`);
          } else {
            // Zero lifts the limit, so a group may hold a gap of "no more
            // than two words" followed by one with no limit at all. Without
            // it a limit set mid-group could never be turned off again.
            maxWords = n === 0 ? undefined : n;
          }
          continue;
        }
      }
    }

    if (mode === "options") {
      // A blank line closes the list. Without this, a labelled paragraph like
      // "I | What the shelves hold..." parses as option "I", because roman
      // numerals and option letters look identical.
      if (text === "") {
        mode = "passage";
        continue;
      }
      const option = /^([A-Za-z])[).:]?\s+(.*)$/.exec(text);
      if (option) {
        options.push({ letter: option[1].toUpperCase(), text: option[2].trim() });
      } else {
        // First non-option line ends the list and begins the passage.
        mode = "passage";
        buffer.push(text);
      }
      continue;
    }

    if (mode === "questions") {
      if (text === "") continue;

      const answer = /^=\s*(.*)$/.exec(text);
      if (answer) {
        applyAnswer(n, answer[1].trim());
        continue;
      }

      const choice = /^([-*])\s+(.*)$/.exec(text);
      if (choice) {
        if (!pending) {
          fail(n, `Option "${text.slice(0, 30)}" has no question above it.`);
        } else {
          pending.choices.push({ text: choice[2].trim(), correct: choice[1] === "*" });
        }
        continue;
      }

      const question = /^(\d+)\s+(CHOICE|TF|YN|MATCH|GAP)\b\s*(.*)$/i.exec(text);
      if (question) {
        closePending();
        pending = {
          line: n,
          number: Number(question[1]),
          kind: question[2].toUpperCase(),
          rest: question[3].trim(),
          choices: [],
        };
        continue;
      }

      // A bare continuation line extends the pending question's text.
      if (pending) {
        pending.rest = `${pending.rest} ${text}`.trim();
      } else {
        fail(n, `Could not read "${text.slice(0, 40)}" — expected "21 CHOICE ...", "= answer", "- option" or GROUP.`);
      }
      continue;
    }

    // --- passage ---
    if (mode === "head") mode = "passage";
    if (text === "") {
      flushParagraph();
    } else {
      buffer.push(text);
    }
  }

  if (mode === "passage") flushParagraph();
  closePending();

  const script = scriptLines.join("\n").trim();

  /** A directive that must be a whole positive number. */
  const positive = (key: string): number | undefined => {
    const raw = meta[key];
    if (raw === undefined || raw === "") return undefined;
    const value = Number(raw);
    if (!Number.isInteger(value) || value <= 0) {
      fail(metaLine[key] ?? chunk.start, `${key} must be a whole number above zero — got "${raw}".`);
      return undefined;
    }
    return value;
  };

  const extras: Pick<ReadingPart, "audio" | "writing" | "speaking"> = {};

  if (meta.AUDIO) {
    if (!isAudioId(meta.AUDIO)) {
      fail(metaLine.AUDIO ?? chunk.start, `AUDIO must be an audio file id from Audio and images, like "a1b2c3d4.mp3" — got "${meta.AUDIO}".`);
    } else {
      const seconds = positive("SECONDS");
      extras.audio = { id: meta.AUDIO, ...(seconds ? { seconds } : {}) };
    }
  } else if (meta.SECONDS) {
    fail(metaLine.SECONDS ?? chunk.start, "SECONDS describes the AUDIO file, but this part has no AUDIO.");
  }

  if (meta.IMAGE && !isImageId(meta.IMAGE)) {
    fail(metaLine.IMAGE ?? chunk.start, `IMAGE must be an image file id, like "e5f6a7b8.png" — got "${meta.IMAGE}".`);
  }

  /** IMAGES holds several ids on one line, separated by spaces. */
  const imageIds: string[] = [];
  if (meta.IMAGES) {
    for (const id of meta.IMAGES.split(/\s+/).filter((x) => x !== "")) {
      if (isImageId(id)) {
        imageIds.push(id);
      } else {
        fail(metaLine.IMAGES ?? chunk.start, `IMAGES must be image file ids, like "e5f6a7b8.png" — got "${id}".`);
      }
    }
  }

  const wordTarget = positive("WORDS");
  if (wordTarget !== undefined) {
    const imageId = meta.IMAGE && isImageId(meta.IMAGE) ? meta.IMAGE : undefined;
    extras.writing = { wordTarget, ...(imageId ? { imageId } : {}) };
  } else if (meta.IMAGE) {
    fail(metaLine.IMAGE ?? chunk.start, "IMAGE belongs to a writing task, but this part has no WORDS.");
  }

  if (meta.PREP || meta.SPEAK) {
    const speakSeconds = positive("SPEAK");
    if (speakSeconds === undefined) {
      fail(metaLine.SPEAK ?? metaLine.PREP ?? chunk.start, "A speaking part needs SPEAK — how many seconds they talk for.");
    } else {
      // PREP may legitimately be none; SPEAK may not.
      const prep = meta.PREP === undefined || meta.PREP.trim() === "0" ? 0 : positive("PREP");
      const hasArgument = argumentFor.length > 0 || argumentAgainst.length > 0;
      extras.speaking = {
        prepSeconds: prep ?? 0,
        speakSeconds,
        ...(imageIds.length > 0 ? { imageIds } : {}),
        ...(hasArgument ? { argument: { for: argumentFor, against: argumentAgainst } } : {}),
      };
    }
  } else {
    if (meta.IMAGES) {
      fail(metaLine.IMAGES ?? chunk.start, "IMAGES belongs to a speaking part, but this part has no SPEAK.");
    }
    if (argumentFor.length > 0 || argumentAgainst.length > 0) {
      fail(chunk.start, "FOR and AGAINST belong to a speaking part, but this part has no SPEAK.");
    }
  }

  return {
    part: chunk.number,
    instruction: meta.INSTRUCTION ?? "",
    layout: meta.LAYOUT?.toLowerCase() === "texts" ? "texts" : "passage",
    ...(script !== "" ? { script } : {}),
    passage: {
      title: meta.TITLE ?? "",
      intro: meta.INTRO || undefined,
      paragraphs,
    },
    options: options.length > 0 ? options : undefined,
    optionsTitle: meta.OPTIONS_TITLE || undefined,
    // Whatever the QUESTIONS section produced, which is nothing at all for a
    // Writing or Speaking part. An empty placeholder group used to be added
    // here, which made a parsed paper differ from the same paper written by
    // hand.
    groups,
    ...extras,
  };
}
