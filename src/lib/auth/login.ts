import { randomBytes } from "node:crypto";
import type { LoginKind } from "@/generated/prisma";
import { prisma } from "@/lib/db/client";
import {
  TOKEN_BYTES,
  TOKEN_LIFETIME_MS,
  canOffer,
  canRedeem,
  reportedStatus,
  type LoginStatus,
  type TokenRow,
} from "./login-token";

/**
 * One login, two places it can happen.
 *
 * The centre PC and the website draw the same QR code, ask the same bot
 * the same question and read the same table. The only difference is the
 * `kind` stored on the code, which decides which session a confirm
 * creates — and the two sessions never share a cookie, so signing in on
 * the website cannot open an exam and sitting an exam cannot sign anyone
 * into the website.
 *
 * Nothing here sets a cookie: only a server action may, so each surface
 * does that itself with what `claim` hands back.
 */

export type { LoginStatus } from "./login-token";

/** Thrown as Error("not-configured"), which is what the screens look for. */
export class BotNotConfigured extends Error {
  constructor() {
    super("not-configured");
    this.name = "BotNotConfigured";
  }
}

/** A new one-time code and the deep link that carries it into Telegram. */
export async function createLoginToken(
  kind: LoginKind,
): Promise<{ token: string; url: string; expiresAt: number }> {
  const botName = process.env.TELEGRAM_BOT_USERNAME;
  // Both are required. A username with no token would draw a QR code that
  // opens a bot which can never answer it.
  if (!process.env.TELEGRAM_BOT_TOKEN || !botName) throw new BotNotConfigured();

  const token = randomBytes(TOKEN_BYTES).toString("base64url");
  const expiresAt = Date.now() + TOKEN_LIFETIME_MS;
  await prisma.loginToken.create({
    data: { token, kind, expiresAt: new Date(expiresAt) },
  });

  return { token, url: `https://t.me/${botName}?start=${token}`, expiresAt };
}

async function load(token: string): Promise<TokenRow | null> {
  const row = await prisma.loginToken.findUnique({
    where: { token },
    select: { status: true, expiresAt: true, studentId: true },
  });
  return row ? { ...row, expiresAt: row.expiresAt.getTime() } : null;
}

/**
 * Where a code stands, for a screen that is polling it.
 *
 * Reads only. The one write it makes is tidying up: a code whose two
 * minutes have passed is stamped EXPIRED so it stops being counted as
 * outstanding, which is bookkeeping rather than a decision.
 */
export async function statusOf(token: string): Promise<LoginStatus> {
  const row = await load(token);
  const status = reportedStatus(row, Date.now());
  if (status === "expired" && row && row.status !== "EXPIRED" && row.status !== "USED") {
    await prisma.loginToken.updateMany({
      where: { token, status: { notIn: ["USED", "EXPIRED"] } },
      data: { status: "EXPIRED" },
    });
  }
  return status;
}

/**
 * The bot has the code and is about to ask the question.
 *
 * Only ever PENDING → SEEN: a code that has already been answered must
 * not be walked backwards into the question again.
 */
export async function markSeen(token: string): Promise<void> {
  await prisma.loginToken.updateMany({
    where: { token, status: "PENDING" },
    data: { status: "SEEN" },
  });
}

/** Whether the bot may put the question for this code. */
export async function offerable(token: string): Promise<boolean> {
  return canOffer(await load(token), Date.now());
}

/**
 * Turn a confirmed code into a student, once.
 *
 * Burning the code and handing back the student happen in the same write,
 * so two tabs polling the same code cannot both be let in. Null means the
 * caller gets nothing: no session, no cookie.
 */
export async function claim(
  token: string,
): Promise<{ id: string; firstName: string; lastName: string | null; username: string | null } | null> {
  const row = await load(token);
  if (!canRedeem(row, Date.now())) return null;

  // Only from CONFIRMED. A second poll on the same code changes nothing
  // and comes back empty-handed.
  const used = await prisma.loginToken.updateMany({
    where: { token, status: "CONFIRMED" },
    data: { status: "USED" },
  });
  if (used.count === 0) return null;

  const claimed = await prisma.loginToken.findUnique({
    where: { token },
    select: { student: { select: { id: true, firstName: true, lastName: true, username: true } } },
  });
  return claimed?.student ?? null;
}

/** Which login a code was drawn for, so a confirm creates the right session. */
export async function kindOf(token: string): Promise<LoginKind | null> {
  const row = await prisma.loginToken.findUnique({
    where: { token },
    select: { kind: true },
  });
  return row?.kind ?? null;
}
