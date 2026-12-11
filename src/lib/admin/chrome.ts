/**
 * Which admin paths are drawn full screen, with no sidebar.
 *
 * Pure and import-free, like roles.ts, so the shell and the tests agree.
 */

/**
 * Two places under /admin deliberately have no sidebar: the sign-in page,
 * because nobody is signed in to navigate yet, and the import flow, because
 * picking pages out of a PDF wants the whole window.
 */
const FULL_SCREEN = ["/admin/login", "/admin/papers/import"];

/**
 * Whether this path gets the super admin's sidebar. Matched on whole
 * segments, so /admin/papers/important is a paper, not the importer.
 */
export function showsSidebar(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  return !FULL_SCREEN.some((p) => path === p || path.startsWith(`${p}/`));
}
