/**
 * What a login may look like. Pure and import-free so it can be checked in a
 * form, in a server action, and in tests without a database between them.
 */

/** Logins are compared lowercase, so "Dilnoza" and "dilnoza" are one account. */
export function normaliseLogin(login: string): string {
  return login.trim().toLowerCase();
}

/**
 * Why this login cannot be used, or null if it can. The character rule is
 * narrow on purpose: a space or a Cyrillic lookalike is how one account
 * quietly becomes two that nobody can tell apart on screen.
 */
export function loginProblem(login: string): string | null {
  const value = normaliseLogin(login);
  if (value === "") return "A login is needed.";
  if (value.length < 3) return "A login needs at least three characters.";
  if (value.length > 32) return "A login can be at most thirty-two characters.";
  if (!/^[a-z0-9._-]+$/.test(value)) {
    return "A login may hold only letters, numbers, dots, dashes and underscores.";
  }
  return null;
}
