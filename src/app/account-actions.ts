"use server";
// The website's half of the login: the same code, the same bot, its own
// session. The centre PC's half is in centre/actions.ts.

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { record } from "@/lib/admin/audit";
import { claim, createLoginToken, statusOf, type LoginStatus } from "@/lib/auth/login";
import { currentStudentId, endWebSession, startWebSession } from "@/lib/auth/web-session";
import { prisma } from "@/lib/db/client";
import { LANG_COOKIE } from "@/lib/i18n/dict";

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

  // They may have chosen their language in the bot, or on another
  // browser. Picking it up here means logging in on a new phone does not
  // ask them again — and never overrides a choice made in this browser.
  const store = await cookies();
  if (!store.get(LANG_COOKIE)) {
    const saved = await prisma.student.findUnique({
      where: { id: student.id },
      select: { lang: true },
    });
    if (saved?.lang) {
      store.set(LANG_COOKIE, saved.lang === "EN" ? "en" : "uz", {
        path: "/",
        maxAge: 31_536_000,
        sameSite: "lax",
      });
    }
  }

  await record({
    userId: null,
    action: "student.web-sign-in",
    entity: "Student",
    entityId: student.id,
    after: { username: student.username },
  });

  return { status: "confirmed", name: student.firstName };
}

/**
 * Remember the language against the student, not just the browser.
 *
 * The cookie is what this browser renders in; this is what the bot reads
 * when it writes to them in Telegram, and what a new browser picks up
 * when they log in on it. Quietly does nothing when nobody is logged in —
 * the cookie alone is right for a visitor who has not said who they are.
 */
export async function rememberLang(lang: "uz" | "en"): Promise<void> {
  const studentId = await currentStudentId();
  if (!studentId) return;
  await prisma.student.update({
    where: { id: studentId },
    data: { lang: lang === "en" ? "EN" : "UZ" },
  });
}

/** Log out of the website. Used by the header menu and the profile page. */
export async function logout(): Promise<void> {
  await endWebSession();
  redirect("/");
}
