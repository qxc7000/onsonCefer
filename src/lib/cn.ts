/**
 * Join class names, dropping the falsy ones.
 *
 * It lives here, in plain TypeScript with no imports, because a server
 * component may not call anything exported from a `"use client"` file —
 * `/admin/papers/[id]/feedback` returned 500 for days for exactly that
 * reason, and neither `tsc` nor `next build` noticed. `components/admin/ui`
 * re-exports it so the client components that already import it from there
 * keep working.
 */
export function cn(...c: Array<string | false | null | undefined>): string {
  return c.filter(Boolean).join(" ");
}
