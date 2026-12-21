/**
 * Question and paper types. The question shapes follow the official sample
 * papers (see reference/); how many of them a paper has, and what the
 * True/False options are called, comes from the exam's spec in ./spec.ts.
 */
import {
  type ExamId,
  type ExamSpec,
  type SkillId,
  type TrueFalseVariant,
  trueFalseLabels,
} from "./spec";

/** Multiple choice with options A-D. Reading Part 4 Q21-24, Part 5 Q34-35. */
export type ChoiceQuestion = {
  kind: "choice";
  number: number;
  prompt: string;
  /** In order; rendered as A, B, C, D. */
  options: string[];
  /** Zero-based index into `options`. */
  answer: number;
};

/**
 * Agree/disagree with the text. Reading Part 4 Q25-29.
 * The official paper labels these "True / False / No Information"
 * — not IELTS's "Not Given".
 */
export type TrueFalseQuestion = {
  kind: "trueFalse";
  number: number;
  prompt: string;
  answer: "true" | "false" | "noInfo";
  /**
   * Which wording the paper prints. "information" (the default) is
   * True/False/Not Given; "views" is Yes/No/Not Given, used where the
   * statement is about what the writer thinks. IELTS uses both in one paper.
   */
  variant?: TrueFalseVariant;
};

/**
 * Pick one item from a lettered list, each usable only once, with more
 * letters supplied than there are questions. Reading Part 2 (texts to
 * statements) and Part 3 (paragraphs to headings) are both this shape.
 */
export type MatchQuestion = {
  kind: "match";
  number: number;
  /** What is being matched — a paragraph numeral, or a text's number. */
  label: string;
  /** Letter of the correct option. */
  answer: string;
};

/**
 * Write a word into a gap. Reading Part 1 (gaps inside the passage) and
 * Part 5 (gaps in sentences below it).
 *
 * `accepted` holds every answer that earns the mark. The official key writes
 * these inline — "SEVEN / 7", "1 O'CLOCK / ONE / 1" — so accepting variants
 * is how the real exam marks, not leniency on our part.
 */
export type GapQuestion = {
  kind: "gap";
  number: number;
  /** Sentence carrying the gap, with `{n}` where the input goes. Omitted when
   *  the gap sits inside the passage itself. */
  sentence?: string;
  accepted: string[];
  /**
   * The paper's own limit, from instructions like "NO MORE THAN THREE WORDS".
   * An answer longer than this is wrong in the real exam, so it is wrong here.
   */
  maxWords?: number;
};

export type Question =
  | ChoiceQuestion
  | TrueFalseQuestion
  | MatchQuestion
  | GapQuestion;

/** One instruction line plus the questions it governs. */
export type QuestionGroup = {
  instruction: string;
  questions: Question[];
};

export type MatchOption = { letter: string; text: string };

export type Paragraph = {
  /** Numeral or number shown beside the paragraph, where the paper shows one. */
  label?: string;
  /** Body text. `{n}` marks an inline gap belonging to question n. */
  text: string;
};

export type Passage = {
  title: string;
  /** Unnumbered lead-in printed above the numbered paragraphs, if present. */
  intro?: string;
  paragraphs: Paragraph[];
};

export type ReadingPart = {
  part: number;
  /** Shown above the passage, e.g. "Read the following text for questions 21-29." */
  instruction: string;
  passage: Passage;
  /**
   * "passage" — one continuous text. "texts" — separate short texts, each its
   * own boxed item, as Part 2 prints them.
   */
  layout?: "passage" | "texts";
  /** The lettered list, for parts whose questions are `match`. */
  options?: MatchOption[];
  /** Heading above that list, e.g. "List of headings:". */
  optionsTitle?: string;
  /** Empty for Writing and Speaking, which ask for production, not answers. */
  groups: QuestionGroup[];

  /** LISTENING: the recording this section's questions are about. */
  audio?: PartAudio;
  /** WRITING: what the task asks the candidate to produce. */
  writing?: WritingTask;
  /** SPEAKING: how long they get to think, and to talk. */
  speaking?: SpeakingTask;

  /**
   * LISTENING: what is said in the recording, speaker by speaker.
   *
   * Staff only. A candidate is meant to listen, so this never reaches a
   * runner they are sitting; it is what a teacher reviews before there is
   * audio, and what the text-to-speech service reads when the real
   * recording is made.
   */
  script?: string;
};

export type PartAudio = {
  /** Stored file id, served by /api/media/[id]. */
  id: string;
  /** Length in seconds, shown before it plays. */
  seconds?: number;
};

export type WritingTask = {
  /** Words the task asks for — 150 for Task 1, 250 for Task 2. */
  wordTarget: number;
  /** Stored file id of a chart or diagram the task refers to. */
  imageId?: string;
};

export type SpeakingTask = {
  /** Thinking time before the recording starts. 0 where there is none. */
  prepSeconds: number;
  /** How long they are expected to speak for. */
  speakSeconds: number;
  /**
   * Stored file ids of the pictures shown beside the question. The multilevel
   * exam shows two for each of parts 4-6 — the same pair all three times, so
   * the ids repeat — and one for part 7. Absent where the part shows none.
   */
  imageIds?: string[];
  /**
   * The two lists shown beside a motion, for the part that argues one rather
   * than answering a question. Part 8 of the multilevel exam only.
   */
  argument?: SpeakingArgument;
};

export type SpeakingArgument = {
  /** Points in favour, as the paper prints them. */
  for: string[];
  /** Points against. */
  against: string[];
};

/**
 * A complete paper for one skill — five Reading parts, two Writing tasks,
 * and so on. What counts as complete is the exam's business, not this type's;
 * `validate.ts` reads the spec and decides.
 */
export type ReadingPaper = {
  slug: string;
  /**
   * A free sample rather than the exam.
   *
   * A sample is one short part, not a whole paper, so the part and
   * question counts the exam fixes do not apply to it. Everything else
   * does: its questions, answers and file ids are checked exactly as a
   * real paper's are. A sample is never sold and never listed for sale.
   */
  sample?: boolean;
  /** Which exam's shape and wording this paper follows. */
  exam: ExamId;
  /** Which of the four skills this paper tests. */
  skill: SkillId;
  title: string;
  /**
   * What a student calls the mock this paper belongs to: "Mock 1". The
   * title keeps the section in it ("Mock 1 — Reading") and is the
   * owner's; this is the half a student is shown.
   */
  mockName?: string;
  /** One line about the paper, for the list of papers. */
  summary: string;
  parts: ReadingPart[];
  /** Total time for the paper. Listening adds transfer time on top. */
  seconds: number;
};

/**
 * Preferred names. `ReadingPaper` and `ReadingPart` came first, when Reading
 * was all there was; the shape turned out to fit all four skills, so both
 * names refer to the same thing.
 */
export type Part = ReadingPart;
export type Paper = ReadingPaper;

/**
 * The three options as the paper prints them. IELTS says "Not Given" where
 * the multilevel paper says "No Information", so the wording comes from the
 * spec rather than being fixed here.
 */
export function trueFalseOptions(
  spec: ExamSpec,
  variant: TrueFalseVariant = "information",
): { value: "true" | "false" | "noInfo"; label: string }[] {
  const labels = trueFalseLabels(spec, variant);
  return [
    { value: "true", label: labels.true },
    { value: "false", label: labels.false },
    { value: "noInfo", label: labels.notGiven },
  ];
}

export const LETTERS = [
  "A", "B", "C", "D", "E", "F", "G", "H", "I", "J",
];

export function questionsOfPart(part: ReadingPart): Question[] {
  return part.groups.flatMap((g) => g.questions);
}

export function questionsOfPaper(paper: ReadingPaper): Question[] {
  return paper.parts.flatMap(questionsOfPart);
}

