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
      summary: "A letter, then a longer essay.",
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
      summary: "Three spoken tasks, recorded.",
      shape: "3 parts",
      marking: CRITERIA,
      parts: 3,
      // No single official figure for the whole section; the time that counts
      // is per task, and each part carries its own.
      questions: 0,
      seconds: 15 * 60,
      transferSeconds: 0,
      audioPlays: 0,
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
  name: "IELTS Academic",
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
