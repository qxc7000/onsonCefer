/**
 * What archiving a paper means, with no database in it.
 *
 * Archiving is not deleting: a paper somebody has sat has marks
 * attributed to it, so the library hides rather than removes. What it
 * *is* is "out of use", and the four flags that would put a paper back
 * in front of somebody are cleared in the same write — an archived
 * paper that is still published is a contradiction, and leaving the
 * flags set would mean unarchiving silently republished it.
 */

/** The flags that put a paper in front of somebody. */
export const LIVE_FLAGS = ["published", "inUse", "freeSample", "forReview"] as const;

export type LiveFlag = (typeof LIVE_FLAGS)[number];

export type ArchiveWrite = { archived: boolean } & Partial<Record<LiveFlag, false>>;

/** The columns to write when archiving or unarchiving. */
export function archiveWrite(archived: boolean): ArchiveWrite {
  if (!archived) return { archived: false };
  return { archived: true, published: false, inUse: false, freeSample: false, forReview: false };
}

/**
 * Why a flag may not be set, or null when it may.
 *
 * Unarchiving does not restore anything: the owner publishes again on
 * purpose, which is the point of having archived it.
 */
export function refuseArchived(paper: { archived: boolean }, what: string): string | null {
  return paper.archived ? `This paper is archived, so it cannot be ${what}. Unarchive it first.` : null;
}
