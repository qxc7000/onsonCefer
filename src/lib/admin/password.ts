import { timingSafeEqual } from "node:crypto";

/**
 * Admin access is a single shared password, not user accounts. There are no
 * students to sign in yet, and a password plus a signed cookie is the smallest
 * honest thing that actually keeps the panel shut.
 *
 * Node-only, and deliberately kept out of ./session.ts so the Edge middleware
 * can import session handling without pulling `node:crypto` in with it.
 */
export function passwordMatches(given: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    throw new Error("ADMIN_PASSWORD is not set — see .env.example");
  }
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  // timingSafeEqual needs equal lengths; comparing them first leaks only the
  // length, which a password form reveals anyway.
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
