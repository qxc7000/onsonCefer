"use server";
// The website's half of the login: the same code, the same bot, its own
// session. The centre PC's half is in centre/actions.ts.

import { redirect } from "next/navigation";
import { record } from "@/lib/admin/audit";
import { claim, createLoginToken, statusOf, type LoginStatus } from "@/lib/auth/login";
import { endWebSession, startWebSession } from "@/lib/auth/web-session";

export async function startLogin(): Promise<{ token: string; url: string; expiresAt: number }> {
  return createLoginToken("WEB");
}

/**
 * Where the code stands, and the session when it is confirmed.
 *
 * The cookie is set here and nowhere else, and only once: `claim` burns
 * the code in the same write that hands back the student, so a code
 * photographed off a screen cannot be redeemed a second time.
 */
export async function pollLogin(token: string): Promise<{ status: LoginStatus; name?: string }> {
  const status = await statusOf(token);
  if (status !== "confirmed") return { status };

  const student = await claim(token);
  // Somebody else got there first between the two reads. The screen draws
  // a new code rather than pretending.
  if (!student) return { status: "expired" };

  await startWebSession(student.id);
  await record({
    userId: null,
    action: "student.web-sign-in",
    entity: "Student",
    entityId: student.id,
    after: { username: student.username },
  });

  return { status: "confirmed", name: student.firstName };
}

/** Log out of the website. Used by the header menu and the profile page. */
export async function logout(): Promise<void> {
  await endWebSession();
  redirect("/");
}
