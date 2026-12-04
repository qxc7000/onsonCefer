import { timingSafeEqual } from "node:crypto";

/**
 * Shared-secret auth for the machine endpoints.
 *
 * These routes are reached by a worker on another machine, not by a browser,
 * so the admin session cookie is no use. A bearer token in the header is the
 * simplest thing that cannot be guessed, and is compared in constant time so
 * the comparison itself leaks nothing about the secret.
 */
export function tokenOk(request: Request): boolean {
  const expected = process.env.IMPORT_TOKEN ?? "";
  // An unset token must deny everything, never allow everything.
  if (expected.length < 24) return false;

  const header = request.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (given.length !== expected.length) return false;

  return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

export function unauthorized(): Response {
  return Response.json(
    {
      ok: false,
      error:
        "Send the shared secret as `Authorization: Bearer <IMPORT_TOKEN>`.",
    },
    { status: 401 },
  );
}
