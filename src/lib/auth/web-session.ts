import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db/client";

/**
 * The student's session on the public website.
 *
 * Deliberately a different cookie, a different name and a different table
 * from the centre PC's. A browser that signed in here must never be able
 * to start an exam on a centre machine, and a PC in the exam room must
 * never carry a website session around after the candidate has gone home.
 *
 * The cookie holds a random id and nothing else. The student it belongs to
 * is a row, so Log out can delete it — a signed cookie carrying the
 * student id would keep working until it expired, whatever we did here.
 */

const COOKIE = "cm_web";
const DAYS = 30;
const MAX_AGE_SECONDS = 60 * 60 * 24 * DAYS;

export type Account = { name: string; username: string | null; photoUrl: string | null };

export const webCookie = {
  name: COOKIE,
  options: {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  },
};

/** The student's display name: their Telegram first and last name. */
function nameOf(student: { firstName: string; lastName: string | null }): string {
  return [student.firstName, student.lastName].filter(Boolean).join(" ") || "Student";
}

/** Start a website session for this student and set the cookie. */
export async function startWebSession(studentId: string): Promise<void> {
  const id = randomBytes(32).toString("base64url");
  await prisma.studentSession.create({
    data: {
      id,
      studentId,
      expiresAt: new Date(Date.now() + MAX_AGE_SECONDS * 1000),
    },
  });
  const store = await cookies();
  store.set(COOKIE, id, webCookie.options);
}

/** The signed-in student's id, or null. Never throws. */
export async function currentStudentId(): Promise<string | null> {
  const store = await cookies();
  const id = store.get(COOKIE)?.value;
  if (!id) return null;
  const session = await prisma.studentSession.findUnique({
    where: { id },
    select: { studentId: true, expiresAt: true },
  });
  if (!session) return null;
  // A session past its date is no session. The row is left for the sweep
  // below rather than deleted here, because reading a page must not write.
  if (session.expiresAt.getTime() <= Date.now()) return null;
  return session.studentId;
}

/**
 * Who is signed in, as the header and the profile page want them.
 *
 * `photoUrl` is null for now: the avatar falls back to the first letter of
 * the name, and a Telegram photo URL carries the bot token in its path, so
 * it could never be linked to directly anyway.
 */
export async function getAccount(): Promise<Account | null> {
  const studentId = await currentStudentId();
  if (!studentId) return null;
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { firstName: true, lastName: true, username: true },
  });
  if (!student) return null;
  return { name: nameOf(student), username: student.username, photoUrl: null };
}

/** End the session: the row first, then the cookie. */
export async function endWebSession(): Promise<void> {
  const store = await cookies();
  const id = store.get(COOKIE)?.value;
  if (id) await prisma.studentSession.deleteMany({ where: { id } });
  store.delete(COOKIE);
}

/** Throw away sessions and codes that have run out. Called by the bot's tick. */
export async function sweepExpired(): Promise<void> {
  const now = new Date();
  await prisma.studentSession.deleteMany({ where: { expiresAt: { lte: now } } });
  await prisma.loginToken.updateMany({
    where: { expiresAt: { lte: now }, status: { notIn: ["USED", "EXPIRED"] } },
    data: { status: "EXPIRED" },
  });
}
