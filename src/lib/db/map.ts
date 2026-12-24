import { scaled } from "@/lib/exam/dev-time";
import type { Exam, Skill } from "@/generated/prisma";
import type { ExamId, SkillId } from "@/lib/exam/spec";
import type { PartAudio, SpeakingTask, WritingTask } from "@/lib/exam/types";

/**
 * Translations between database enums and the domain's string ids, shared by
 * the public loader and the admin loader so the two cannot drift apart.
 */

export const EXAM_FROM_DB: Record<Exam, ExamId> = {
  MULTILEVEL: "multilevel",
  IELTS_ACADEMIC: "ielts-academic",
};

export const EXAM_TO_DB: Record<ExamId, Exam> = {
  multilevel: "MULTILEVEL",
  "ielts-academic": "IELTS_ACADEMIC",
};

export const SKILL_FROM_DB: Record<Skill, SkillId> = {
  LISTENING: "listening",
  READING: "reading",
  WRITING: "writing",
  SPEAKING: "speaking",
};

export const SKILL_TO_DB: Record<SkillId, Skill> = {
  listening: "LISTENING",
  reading: "READING",
  writing: "WRITING",
  speaking: "SPEAKING",
};

/** The columns only one skill uses. Absent unless that skill filled them in. */
type SkillColumns = {
  audioId: string | null;
  audioSeconds: number | null;
  wordTarget: number | null;
  imageId: string | null;
  prepSeconds: number | null;
  speakSeconds: number | null;
  speakingImageIds: string[];
  argumentFor: string[];
  argumentAgainst: string[];
};

export type PartExtras = {
  audio?: PartAudio;
  writing?: WritingTask;
  speaking?: SpeakingTask;
};

/**
 * Builds the per-skill blocks of a domain part. Each is omitted entirely
 * rather than present-and-empty, so a Reading part carries no trace of
 * Listening's columns and round-trips unchanged.
 */
export function partExtras(row: SkillColumns): PartExtras {
  const extras: PartExtras = {};

  if (row.audioId !== null) {
    extras.audio = {
      id: row.audioId,
      ...(row.audioSeconds !== null ? { seconds: row.audioSeconds } : {}),
    };
  }

  if (row.wordTarget !== null) {
    extras.writing = {
      wordTarget: row.wordTarget,
      ...(row.imageId !== null ? { imageId: row.imageId } : {}),
    };
  }

  if (row.prepSeconds !== null || row.speakSeconds !== null) {
    const argument =
      row.argumentFor.length > 0 || row.argumentAgainst.length > 0
        ? { for: row.argumentFor, against: row.argumentAgainst }
        : undefined;
    extras.speaking = {
      // Scaled with everything else, so a rehearsed Speaking part records
      // for seconds rather than minutes.
      prepSeconds: scaled(row.prepSeconds ?? 0),
      speakSeconds: scaled(row.speakSeconds ?? 0),
      // Omitted rather than present-and-empty, so a part with no pictures
      // round-trips back to exactly what was imported.
      ...(row.speakingImageIds.length > 0 ? { imageIds: row.speakingImageIds } : {}),
      ...(argument ? { argument } : {}),
    };
  }

  return extras;
}
