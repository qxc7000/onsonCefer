import type { Prisma } from "@/generated/prisma";
import { prisma } from "@/lib/db/client";

/**
 * Where a conversation has got to.
 *
 * Stored rather than held in memory, so a deploy or a crash does not drop
 * somebody halfway through booking. Each step knows only what it needs:
 * the draft is whatever has been chosen so far, and nothing in it is
 * trusted — every value is checked again when the booking is made.
 */

export type Step =
  | "idle"
  | "kind"
  | "test"
  | "place"
  | "day"
  | "time"
  | "name"
  | "phone"
  | "summary"
  | "pay"
  | "writing"
  /** A photo arrived and more than one booking could take it. */
  | "which";

export type Draft = {
  testId?: string;
  kind?: string;
  place?: "CENTRE" | "ONLINE";
  day?: string;
  slotStart?: string;
  fullName?: string;
  phone?: string;
  code?: string;
  /** The message being edited as the steps move, so one message is reused. */
  messageId?: number;
  /** A photo waiting for the student to say which booking it pays for. */
  photo?: string;
};

export type State = { step: Step; draft: Draft };

const EMPTY: State = { step: "idle", draft: {} };

export async function readState(chatId: string): Promise<State> {
  const row = await prisma.botState.findUnique({ where: { chatId } });
  if (!row) return { ...EMPTY };
  return { step: row.step as Step, draft: (row.draft as Draft) ?? {} };
}

export async function writeState(chatId: string, state: State): Promise<void> {
  await prisma.botState.upsert({
    where: { chatId },
    update: { step: state.step, draft: state.draft as Prisma.InputJsonValue },
    create: { chatId, step: state.step, draft: state.draft as Prisma.InputJsonValue },
  });
}

/**
 * Remember which message is the live step.
 *
 * A press is only believed when it comes from this message. Otherwise a
 * student who scrolls up and taps a button from three steps ago drives
 * the booking backwards without the bot noticing.
 */
export async function rememberStepMessage(chatId: string, messageId: number): Promise<void> {
  const row = await prisma.botState.findUnique({ where: { chatId } });
  if (!row) return;
  const draft = ((row.draft as Draft) ?? {}) as Draft;
  await prisma.botState.update({
    where: { chatId },
    data: { draft: { ...draft, messageId } as Prisma.InputJsonValue },
  });
}

export async function clearState(chatId: string): Promise<void> {
  await prisma.botState.deleteMany({ where: { chatId } });
}
