/**
 * What shape each section has, per exam. These were constants in the
 * validator — 5 parts, 35 questions, "No Information" — which was the Uzbek
 * multilevel paper's Reading hardcoded. Two exams with four sections each is
 * eight different shapes, so the shape is data now.
 */

export type ExamId = "multilevel" | "ielts-academic";

export type SkillId = "listening" | "reading" | "writing" | "speaking";

/** One of the four sections, as this exam sits it. */
export type Section = {
  id: SkillId;
  name: string;
  /** What the section asks of you, in one line. */
  summary: string;
  /** Its official shape, in words, for the section box. */
  shape: string;
  /** How it is marked. */
  marking: string;

  /** How many parts a complete paper has. */
  parts: number;
  /** How many questions, across all parts. Zero for Writing and Speaking,
   *  which ask for production rather than answers. */
  questions: number;
  /** Time for the whole paper. */
  seconds: number;
  /** Extra time to copy answers across. Listening only. */
  transferSeconds: number;
  /**
   * How many times a Listening recording may be played. The official
   * multilevel paper says "You will hear each recording twice"; IELTS plays
   * each section once only. Zero for the sections with no audio.
   */
  audioPlays: number;
  /**
   * Raw mark to reported level, highest first. Absent where the section is
   * not marked by counting right answers, and absent where the exam board
   * does not publish a conversion we can stand behind — an invented table
   * would be worse than no figure.
   */
  bands?: ScoreBand[];
  /** Printed under the result, so a figure is never passed off as official. */
  bandCaveat?: string;

  /**
   * SPEAKING: every part, in the order it is sat. Present only where the exam
   * publishes a per-part shape — the multilevel exam does, IELTS does not.
   */
  speakingParts?: SpeakingPartShape[];
  /** SPEAKING: the official stages the parts group back into for marking. */
  speakingStages?: SpeakingStageShape[];
  /** WRITING: every task the paper sets, in order. */
  writingTasks?: WritingTaskShape[];
};

/**
 * The official stage a Speaking part belongs to. Eight parts are sat, but only
 * four marks are given — one per stage.
 */
export type SpeakingStage = "1.1" | "1.2" | "2" | "3";

/** One Speaking part, as the candidate meets it. */
export type SpeakingPartShape = {
  /** 1-based, the order it is sat in. */
  part: number;
  stage: SpeakingStage;
  /** Thinking time before recording starts. Zero where there is none. */
  prepSeconds: number;
  /** How long the recording runs for. */
  speakSeconds: number;
  /**
   * How many pictures the part shows. Parts 4-6 show the same two, so the
   * count repeats rather than the parts referring to one another — a part
   * stays readable on its own.
   */
  images: number;
  /**
   * True where the part shows a motion with a "for" and an "against" list
   * instead of a question. Part 8 only.
   */
  argument: boolean;
};

/** One Speaking stage: which parts it covers, and what it is marked out of. */
export type SpeakingStageShape = {
  stage: SpeakingStage;
  /** The parts it covers, by 1-based part number. */
  parts: number[];
  /** Its maximum mark. The four sum to 21. */
  max: number;
};

/** One Writing task, as the paper sets it. */
export type WritingTaskShape = {
  /** The official label: "1.1", "1.2", "2". */
  task: string;
  /** What kind of writing it asks for. */
  name: string;
  /** The shortest acceptable length, in words. */
  wordsMin: number;
  /** The longest. Equal to `wordsMin` where the task names one figure. */
  wordsMax: number;
  /**
   * What the task is marked out of, or null while that is unknown. The
   * official UZBMB criteria for the three-task format have not been supplied,
   * and a maximum invented here would end up on a candidate's result. A null
   * means the marking screen takes a raw mark and says the maximum is unset.
   */
  max: number | null;
};

/** Raw-mark range mapped to a reported level or band. */
export type ScoreBand = {
  label: string;
  from: number;
  to: number;
  /** What the reported figure looks like, where the exam has a second scale. */
  reported?: string;
};

export type TrueFalseLabels = {
  /** Shown on the paper, in order. */
  true: string;
  false: string;
  notGiven: string;
};

/**
 * IELTS runs two of these in the same paper, with different wording:
 * "agrees with the information given" takes TRUE/FALSE/NOT GIVEN, while
 * "agrees with the views of the writer" takes YES/NO/NOT GIVEN. The multilevel
 * paper has only the first.
 */
export type TrueFalseVariant = "information" | "views";

export type TrueFalseSet = {
  information: TrueFalseLabels;
  views?: TrueFalseLabels;
};

export type ExamSpec = {
  id: ExamId;
  name: string;
  /** One line about the exam, for the page where you pick one. */
  blurb: string;
  /** The four sections, in the order the exam sits them. */
  sections: Section[];
  trueFalse: TrueFalseSet;
};

const AUTO = "Marked automatically";
const CRITERIA = "Marked against the official criteria";

/**
 * UZBMB's approximate guide, which it gives for Listening and Reading
 * together — both papers are 35 marks, so one table covers both.
 */
const CEFR_BANDS: ScoreBand[] = [
  { label: "C1", from: 28, to: 35, reported: "65–75" },
  { label: "B2", from: 18, to: 27, reported: "51–64" },
  { label: "B1", from: 10, to: 17, reported: "38–50" },
  { label: "Below B1", from: 0, to: 9, reported: "0–37" },
];

const UZBMB_CAVEAT =
  "UZBMB's own approximate guide for Listening and Reading. The real exam scores each session with the Rasch method and standardises against everyone who sat it, which cannot be reproduced from a raw mark.";

/**
 * The eight Speaking parts of the multilevel exam, with the time each one
 * allows. Four of them carry pictures: parts 4, 5 and 6 share one pair, and
 * part 7 has its own.
 */
const MULTILEVEL_SPEAKING_PARTS: SpeakingPartShape[] = [
  { part: 1, stage: "1.1", prepSeconds: 0, speakSeconds: 30, images: 0, argument: false },
  { part: 2, stage: "1.1", prepSeconds: 0, speakSeconds: 30, images: 0, argument: false },
  { part: 3, stage: "1.1", prepSeconds: 0, speakSeconds: 30, images: 0, argument: false },
  { part: 4, stage: "1.2", prepSeconds: 0, speakSeconds: 45, images: 2, argument: false },
  { part: 5, stage: "1.2", prepSeconds: 0, speakSeconds: 30, images: 2, argument: false },
  { part: 6, stage: "1.2", prepSeconds: 0, speakSeconds: 30, images: 2, argument: false },
  { part: 7, stage: "2", prepSeconds: 60, speakSeconds: 120, images: 1, argument: false },
  { part: 8, stage: "3", prepSeconds: 60, speakSeconds: 120, images: 0, argument: true },
];

/**
 * Eight recordings, four marks. Full marks on an early stage mean "above A2"
 * and nothing more — each stage is anchored to a level and capped there, which
 * is what makes this unlike a single IELTS scale. See docs/marking.md.
 */
const MULTILEVEL_SPEAKING_STAGES: SpeakingStageShape[] = [
  { stage: "1.1", parts: [1, 2, 3], max: 5 },
  { stage: "1.2", parts: [4, 5, 6], max: 5 },
  { stage: "2", parts: [7], max: 5 },
  { stage: "3", parts: [8], max: 6 },
];

/** The three tasks the multilevel Writing paper sets, officially across two parts. */
const MULTILEVEL_WRITING_TASKS: WritingTaskShape[] = [
  { task: "1.1", name: "Informal letter", wordsMin: 50, wordsMax: 50, max: null },
  { task: "1.2", name: "Formal letter", wordsMin: 120, wordsMax: 150, max: null },
  { task: "2", name: "Forum post", wordsMin: 180, wordsMax: 200, max: null },
];

/**
 * Raw Speaking mark out of 21 to the reported score out of 75, as UZBMB
 * publishes it. The curve is not linear and does not pass through the origin
 * in a straight line — half a mark is already 10 — so this is a lookup and
 * must never be interpolated.
 */
const SPEAKING_75: ReadonlyArray<readonly [number, number]> = [
  [21, 75], [20.5, 73], [20, 71], [19.5, 69], [19, 67], [18.5, 65],
  [18, 64], [17.5, 63], [17, 61], [16.5, 59], [16, 57], [15.5, 56],
  [15, 54], [14.5, 52], [14, 51], [13.5, 50], [13, 49], [12.5, 47],
  [12, 46], [11.5, 45], [11, 43], [10.5, 42], [10, 40], [9.5, 39],
  [9, 38], [8.5, 37], [8, 35], [7.5, 33], [7, 32], [6.5, 30],
  [6, 29], [5.5, 27], [5, 26], [4.5, 24], [4, 23], [3.5, 21],
  [3, 19], [2.5, 17], [2, 15], [1.5, 13], [1, 11], [0.5, 10],
  [0, 0],
];

const SPEAKING_SCORE_75 = new Map<number, number>(SPEAKING_75);

/**
 * The reported Speaking score out of 75 for a raw mark out of 21, or null
 * where the raw mark is not one this table covers. Half marks are allowed;
 * quarters are not, and a caller handed one must show the raw mark rather
 * than round into a figure UZBMB never published.
 */
export function speakingScore75(raw: number): number | null {
  return SPEAKING_SCORE_75.get(raw) ?? null;
}

export const SPEAKING_RAW_MAX = 21;

/**
 * Correct answers out of 35 to a score out of 75, interpolated inside each of
 * UZBMB's four bands. Approximate: the real exam uses a Rasch model that
 * standardises against everyone who sat the session, which a raw count cannot
 * reproduce. Every result built on this carries LR_SCORE_CAVEAT.
 */
const LR_75: ReadonlyArray<{ from: number; to: number; low: number; high: number }> = [
  { from: 28, to: 35, low: 65, high: 75 },
  { from: 18, to: 27, low: 51, high: 64 },
  { from: 10, to: 17, low: 38, high: 50 },
  { from: 0, to: 9, low: 0, high: 37 },
];

export const LR_SCORE_CAVEAT =
  "Approximate. UZBMB scores Listening and Reading with the Rasch method against everyone who sat the session, which cannot be reproduced from a count of right answers.";

/**
 * The reported Listening or Reading score out of 75 for a count of correct
 * answers. Always approximate — show it with LR_SCORE_CAVEAT beside it.
 */
export function listeningReadingScore75(correct: number): number {
  const clamped = Math.min(Math.max(correct, 0), 35);
  const band = LR_75.find((b) => clamped >= b.from && clamped <= b.to) ?? LR_75[LR_75.length - 1];
  const span = band.to - band.from;
  if (span === 0) return band.high;
  const within = (clamped - band.from) / span;
  return Math.round(band.low + within * (band.high - band.low));
}

/**
 * UZBMB's Writing conversion, once someone supplies it. Null, deliberately:
 * the official criteria for the three-task format are not in the repo, and
 * an estimate here would end up on a candidate's result. The table goes in
 * here and nothing else changes — see docs/marking.md.
 */
const WRITING_SCORE_75: ReadonlyMap<number, number> | null = null;

/**
 * The Writing score out of 75 for a raw mark, or null while no official
 * conversion is known — which is always, for now. A null means the result
 * shows the raw Writing mark and says the conversion is not set.
 */
export function writingScore75(raw: number): number | null {
  return WRITING_SCORE_75?.get(raw) ?? null;
}

/** Whether a Writing raw mark can be reported out of 75 at all. */
export function hasWritingConversion(): boolean {
  return WRITING_SCORE_75 !== null;
}

/** The level a score out of 75 reports, highest first. */
export const LEVELS_FROM_75: ScoreBand[] = [
  { label: "C1", from: 65, to: 75 },
  { label: "B2", from: 51, to: 64 },
  { label: "B1", from: 38, to: 50 },
  { label: "Below B1", from: 0, to: 37 },
];

/**
 * The level a score out of 75 reports. Below 38 this is "Below B1", which is
 * a statement that the exam awarded no level rather than a level itself.
 */
export function levelFor75(score: number): string {
  const band =
    LEVELS_FROM_75.find((b) => score >= b.from && score <= b.to) ??
    LEVELS_FROM_75[LEVELS_FROM_75.length - 1];
  return band.label;
}

/** Whether a score out of 75 earns a level at all. */
export function hasLevel(score: number): boolean {
  return score >= 38;
}

/** What a Writing task asks for, in the words the paper prints. */
export function wordGuidance(task: WritingTaskShape): string {
  return task.wordsMin === task.wordsMax
    ? `about ${task.wordsMin} words`
    : `${task.wordsMin}–${task.wordsMax} words`;
}

/**
 * The figures Cambridge prints in its practice books for Academic Reading,
 * where they are explicitly marked as guidance — the real conversion shifts
 * slightly between test versions.
 */
const IELTS_READING_BANDS: ScoreBand[] = [
  { label: "9.0", from: 39, to: 40 },
  { label: "8.5", from: 37, to: 38 },
  { label: "8.0", from: 35, to: 36 },
  { label: "7.5", from: 33, to: 34 },
  { label: "7.0", from: 30, to: 32 },
  { label: "6.5", from: 27, to: 29 },
  { label: "6.0", from: 23, to: 26 },
  { label: "5.5", from: 19, to: 22 },
  { label: "5.0", from: 15, to: 18 },
  { label: "4.5", from: 13, to: 14 },
  { label: "4.0", from: 10, to: 12 },
  { label: "3.5", from: 8, to: 9 },
  { label: "3.0", from: 6, to: 7 },
  { label: "Below 3.0", from: 0, to: 5 },
];

export const MULTILEVEL: ExamSpec = {
  id: "multilevel",
  name: "Multilevel",
  blurb:
    "Uzbekistan's national certificate. One sitting covers B1, B2 and C1, and the result is a level rather than a score out of nine.",
  sections: [
    {
      id: "listening",
      name: "Listening",
      summary: "Six recordings, each played twice.",
      shape: "6 parts · 35 questions · about 35 minutes, then 10 to transfer answers",
      marking: AUTO,
      parts: 6,
      questions: 35,
      seconds: 35 * 60,
      // The official paper gives ten minutes after the audio to copy answers
      // onto the answer sheet.
      transferSeconds: 10 * 60,
      // "You will hear each recording twice" — the official paper's rubric.
      audioPlays: 2,
      bands: CEFR_BANDS,
      bandCaveat: UZBMB_CAVEAT,
    },
    {
      id: "reading",
      name: "Reading",
      summary: "Five texts in one hour, with no extra time to transfer answers.",
      shape: "5 parts · 35 questions · 1 hour",
      marking: AUTO,
      parts: 5,
      questions: 35,
      seconds: 60 * 60,
      transferSeconds: 0,
      audioPlays: 0,
      bands: CEFR_BANDS,
      bandCaveat: UZBMB_CAVEAT,
    },
    {
      id: "writing",
      name: "Writing",
      summary: "Two letters, then a forum post.",
      shape: "3 tasks · 1 hour",
      marking: CRITERIA,
      // Officially two parts holding three tasks between them. The paper
      // carries one part per task, because three tasks produce three marks
      // and each is written and marked on its own.
      parts: 3,
      questions: 0,
      seconds: 60 * 60,
      transferSeconds: 0,
      audioPlays: 0,
      writingTasks: MULTILEVEL_WRITING_TASKS,
      // Deliberately no bands. The official per-task maximums and the
      // conversion to 75 have not been supplied — see writingScore75.
    },
    {
      id: "speaking",
      name: "Speaking",
      summary: "Eight questions, recorded one at a time.",
      shape: "8 questions · 4 stages · about 15 minutes",
      marking: CRITERIA,
      // Eight parts, one recording each. The official exam describes four
      // stages, and the marking screen groups the parts back into them; the
      // runner stays simple and records one take per part.
      parts: 8,
      // No single official figure for the whole section; the time that counts
      // is per task, and each part carries its own.
      questions: 0,
      seconds: 15 * 60,
      transferSeconds: 0,
      audioPlays: 0,
      speakingParts: MULTILEVEL_SPEAKING_PARTS,
      speakingStages: MULTILEVEL_SPEAKING_STAGES,
    },
  ],
  trueFalse: {
    information: { true: "True", false: "False", notGiven: "No Information" },
  },
};

/**
 * IELTS Academic Reading. The raw-to-band figures below are the ones Cambridge
 * prints in its practice books, where they are explicitly marked as guidance —
 * the real conversion shifts slightly between test versions, so this is an
 * estimate and is labelled as one.
 */
export const IELTS_ACADEMIC: ExamSpec = {
  id: "ielts-academic",
  name: "IELTS",
  blurb:
    "The international test used for university entry. Scored in half bands from 0 to 9, with the Reading passages getting harder as you go.",
  sections: [
    {
      id: "listening",
      name: "Listening",
      summary: "Four recordings, each played once only.",
      shape: "4 sections · 40 questions · about 30 minutes, then 10 to transfer answers",
      marking: AUTO,
      parts: 4,
      questions: 40,
      seconds: 30 * 60,
      transferSeconds: 10 * 60,
      // IELTS plays each section once only.
      audioPlays: 1,
      // Deliberately no bands. Cambridge prints a separate Listening
      // conversion from the Reading one, and inventing a table would be
      // worse than reporting the raw mark and saying so.
    },
    {
      id: "reading",
      name: "Reading",
      summary: "Three passages in one hour, getting progressively harder.",
      shape: "3 passages · 40 questions · 1 hour",
      marking: AUTO,
      parts: 3,
      questions: 40,
      seconds: 60 * 60,
      transferSeconds: 0,
      audioPlays: 0,
      bands: IELTS_READING_BANDS,
      bandCaveat:
        "An estimate. IELTS does not publish one fixed Reading conversion — the figures Cambridge prints in its practice books are marked as guidance and move slightly between test versions.",
    },
    {
      id: "writing",
      name: "Writing",
      summary: "Describe a chart, then write an essay.",
      shape: "2 tasks · 1 hour",
      marking: CRITERIA,
      parts: 2,
      questions: 0,
      seconds: 60 * 60,
      transferSeconds: 0,
      audioPlays: 0,
    },
    {
      id: "speaking",
      name: "Speaking",
      summary: "An interview, a long turn, then a discussion.",
      shape: "3 parts · 11–14 minutes",
      marking: CRITERIA,
      parts: 3,
      questions: 0,
      seconds: 14 * 60,
      transferSeconds: 0,
      audioPlays: 0,
    },
  ],
  trueFalse: {
    information: { true: "True", false: "False", notGiven: "Not Given" },
    views: { true: "Yes", false: "No", notGiven: "Not Given" },
  },
};

export const EXAM_SPECS: Record<ExamId, ExamSpec> = {
  multilevel: MULTILEVEL,
  "ielts-academic": IELTS_ACADEMIC,
};

export function specFor(id: ExamId): ExamSpec {
  return EXAM_SPECS[id];
}

export function isExamId(value: string): value is ExamId {
  return value === "multilevel" || value === "ielts-academic";
}

/** Both exams, in the order they are offered. */
export const ALL_EXAMS: ExamSpec[] = [MULTILEVEL, IELTS_ACADEMIC];

export const ALL_SKILLS: SkillId[] = [
  "listening",
  "reading",
  "writing",
  "speaking",
];

export function isSkillId(value: string): value is SkillId {
  return (ALL_SKILLS as string[]).includes(value);
}

export function sectionOf(spec: ExamSpec, id: string): Section | undefined {
  return spec.sections.find((s) => s.id === id);
}

/**
 * The section, insisting it exists. Every exam defines all four, so a miss
 * means a typo rather than a gap worth handling at the call site.
 */
export function shapeOf(spec: ExamSpec, skill: SkillId): Section {
  const section = sectionOf(spec, skill);
  if (!section) {
    throw new Error(`${spec.name} has no ${skill} section defined`);
  }
  return section;
}

/** What a size is counted in, on a page a student reads. */
export type SizeUnit = "parts" | "questions" | "tasks";

/**
 * How big a section is, in the exam's own terms, for a student.
 *
 * One answer, used by every page that prints a size, because the two
 * that worked it out for themselves disagreed: the landing page said
 * Speaking was "parts 1.1, 1.2, 2, 3 · questions 8" and the catalogue
 * said "8 parts". Both were describing the same thing.
 *
 * Speaking is the one that needs saying out loud. Eight recordings are
 * made, and the exam groups them into stages 1.1, 1.2, 2 and 3 — which
 * it calls parts 1, 2 and 3. So a student is told "3 parts · 8
 * questions". The internal eight-part numbering stays internal: it is
 * what the editor and the review screen count.
 */
export function sectionSize(spec: ExamSpec, skill: SkillId): [number, SizeUnit][] {
  const shape = shapeOf(spec, skill);
  if (shape.writingTasks) return [[shape.writingTasks.length, "tasks"]];
  if (shape.speakingParts) {
    const parts = new Set((shape.speakingStages ?? []).map((s) => s.stage.split(".")[0]));
    return [
      [parts.size || shape.parts, "parts"],
      [shape.speakingParts.length, "questions"],
    ];
  }
  return [
    [shape.parts, "parts"],
    [shape.questions, "questions"],
  ];
}

/** The wording for one variant, falling back to the information set. */
export function trueFalseLabels(
  spec: ExamSpec,
  variant: TrueFalseVariant = "information",
): TrueFalseLabels {
  return variant === "views" && spec.trueFalse.views
    ? spec.trueFalse.views
    : spec.trueFalse.information;
}

/** Whether this exam prints a "views of the writer" variant at all. */
export function supportsViews(spec: ExamSpec): boolean {
  return spec.trueFalse.views !== undefined;
}

/**
 * The band a raw mark falls in, or null where this section has no published
 * conversion. Callers must show the raw mark in that case rather than guess.
 */
export function bandFor(section: Section, correct: number): ScoreBand | null {
  if (!section.bands) return null;
  return (
    section.bands.find((b) => correct >= b.from && correct <= b.to) ??
    section.bands[section.bands.length - 1]
  );
}
