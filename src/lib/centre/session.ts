import { SignJWT, jwtVerify } from "jose";

/**
 * The student session on a centre PC.
 *
 * Deliberately a different cookie from the staff one. A PC in the exam room
 * must never reach the admin panel because somebody signed in on it this
 * morning, and a teacher's cookie must never start a sitting.
 */

const COOKIE = "onsoncefer_student";
const MAX_AGE_SECONDS = 60 * 60 * 4;

export type StudentSession = {
  studentId: string;
  firstName: string;
  username: string | null;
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

export async function createStudentToken(session: StudentSession): Promise<string> {
  return new SignJWT({ firstName: session.firstName, username: session.username })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(session.studentId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(secret());
}

/** Never throws: an unreadable cookie is an empty PC, not an error. */
export async function readStudentToken(
  token: string | undefined,
): Promise<StudentSession | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const { sub, firstName, username } = payload;
    if (typeof sub !== "string" || sub === "") return null;
    return {
      studentId: sub,
      firstName: typeof firstName === "string" ? firstName : "",
      username: typeof username === "string" ? username : null,
    };
  } catch {
    return null;
  }
}

export const studentCookie = {
  name: COOKIE,
  options: {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  },
};
