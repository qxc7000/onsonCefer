import type { ExamId, SkillId } from "@/lib/exam/spec";
import type { Problem } from "@/lib/exam/validate";

export type Q = {
  id: string;
  number: number;
  kind: string;
  prompt: string | null;
  choices: string[];
  answerIndex: number | null;
  answerTf: string | null;
  tfVariant: string | null;
  label: string | null;
  answerLetter: string | null;
  sentence: string | null;
  accepted: string[];
  maxWords: number | null;
};

export type Part = {
  id: string;
  number: number;
  title: string;
  instruction: string;
  intro: string | null;
  optionsTitle: string | null;
  audioId: string | null;
  audioName: string | null;
  audioSeconds: number | null;
  wordTarget: number | null;
  imageId: string | null;
  imageName: string | null;
  prepSeconds: number | null;
  speakSeconds: number | null;
  /** SPEAKING: one entry per picture slot the exam gives this part. */
  speakingImages: { id: string | null; name: string | null }[];
  argumentFor: string[];
  argumentAgainst: string[];
  /** LISTENING: what is said in the recording. Staff only. */
  script: string | null;
  paragraphs: { id: string; label: string | null; text: string }[];
  options: { id: string; letter: string; text: string }[];
  groups: { id: string; instruction: string; questions: Q[] }[];
};

export type Paper = {
  id: string;
  /** The owner's name: "Mock 1 — Listening". */
  title: string;
  /** What a student is shown: "Mock 1". Null falls back to the title. */
  mockName: string | null;
  slug: string;
  summary: string;
  seconds: number;
  published: boolean;
  /** The paper a new sitting of this section is given. */
  inUse: boolean;
  /** Offered free to anyone, without booking. */
  freeSample: boolean;
  /** Waiting on a teacher to read it. */
  forReview: boolean;
  exam: ExamId;
  skill: SkillId;
  parts: Part[];
  problems: Problem[];
};

/** The four kinds a question can be, in the order the buttons offer them. */
export const KINDS = [
  { id: "CHOICE", label: "Choice" },
  { id: "TRUE_FALSE", label: "True / False" },
  { id: "MATCH", label: "Matching" },
  { id: "GAP", label: "Gap" },
] as const;
