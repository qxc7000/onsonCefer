/**
 * What a student calls a test.
 *
 * A paper's `title` is the owner's name for it — "Mock 1 — Listening" —
 * and it belongs in the admin. A student is already looking at a Listening
 * heading or a Listening chip when they read it, so printing the section
 * again gives "Listening · Mock 1 — Listening". The name they see is the
 * mock's: "Mock 1".
 *
 * `mockName` is null on every paper made before the field existed, so the
 * title up to the em dash stands in. The separator is the one the authored
 * papers use (" — ", spaced em dash); a title without one is already just
 * a name and is returned whole.
 */
export function mockNameOf(paper: { mockName?: string | null; title: string }): string {
  const stored = paper.mockName?.trim();
  if (stored) return stored;
  const [before] = paper.title.split("—");
  return before.trim() || paper.title.trim();
}
