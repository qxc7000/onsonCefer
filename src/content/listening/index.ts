import type { ReadingPaper } from "@/lib/exam/types";

/**
 * Complete Listening papers, as authored source.
 *
 * Empty: the platform is the source of truth for content, and papers are added
 * through the admin panel. Anything listed here is pushed into the database by
 * `npm run db:seed`, which replaces by slug — so a paper belongs here only if
 * you want it rebuilt from code on every seed.
 */
export const listeningPapers: ReadingPaper[] = [];
