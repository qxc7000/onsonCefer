import { SignJWT, jwtVerify } from "jose";
import { type Role, isRole } from "./roles";

/**
 * Staff sessions. Everything here must run in the Edge runtime, because the
 * middleware verifies the cookie before any page is reached — so `jose` and
 * nothing from `node:*`. The password check lives in ./password.ts, which the
 * middleware never imports.
 *
 * The token says who signed in and as what. It does **not** prove the account
 * is still active: that lives in the database, which the Edge runtime cannot
 * reach, so every server action checks again. A teacher deactivated mid-shift
 * keeps a valid cookie and is still refused at the point of doing anything.
 */

const COOKIE = "onsoncefer_staff";
const MAX_AGE_SECONDS = 60 * 60 * 12;

export type Session = {
  /** The User row's id. */
  userId: string;
  role: Role;
  /** Shown in the corner of the panel, so it need not be fetched to render. */
  name: string;
};

function secret(): Uint8Array {
  const value = process.env.ADMIN_SESSION_SECRET;
  if (!value || value.length < 32) {
    throw new Error(
      "ADMIN_SESSION_SECRET is missing or shorter than 32 characters — see .env.example",
    );
  }
  return new TextEncoder().encode(value);
}

export async function createSessionToken(session: Session): Promise<string> {
  return new SignJWT({ role: session.role, name: session.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(session.userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(secret());
}

/**
 * The session a token carries, or null if it is missing, expired, signed with
 * another secret, or carries a role this build does not have. Never throws on
 * a bad token — an unreadable cookie is a signed-out visitor, not an error.
 */
export async function readSessionToken(
  token: string | undefined,
): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const { sub, role, name } = payload;
    if (typeof sub !== "string" || sub === "") return null;
    if (!isRole(role)) return null;
    return { userId: sub, role, name: typeof name === "string" ? name : "" };
  } catch {
    return null;
  }
}

export const sessionCookie = {
  name: COOKIE,
  maxAge: MAX_AGE_SECONDS,
  options: {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  },
};
