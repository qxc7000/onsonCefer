import { attemptsLeft } from "./rules";

/**
 * What this student does next with this booking.
 *
 * One answer, for the test page, the profile, the bot's My tests and the
 * centre's tickets. Before this there were four: `stateOf` in `mine.ts`,
 * `stateOfTest` beside it, the bot's own four-way status (which never
 * moved past "Booked", so a finished test still said so), and
 * `myTickets`, which treated a finished sitting as spent and so ignored
 * an extra try the owner had given.
 *
 * Pure, so every surface can be tested against the same table.
 */

export type NextStep =
  /** Not paid yet. */
  | { step: "pay"; code: string }
  /** The screenshot is in; the owner is looking. */
  | { step: "wait"; code: string }
  /** Refused, with the owner's reason. They can send another. */
  | { step: "sendAgain"; code: string; reason: string }
  /** Paid, online, not sat: a Start button. */
  | { step: "start" }
  /** Paid, at the centre: a time and a place. */
  | { step: "come"; at: Date }
  /** Sat, not finished: carry on. */
  | { step: "continue" }
  /** Finished; a teacher has it. */
  | { step: "marking" }
  /** Marked and released. */
  | { step: "result"; sittingId: string }
  /** The booking is over: expired or cancelled. */
  | { step: "closed"; code: string }
  /** Nothing here. */
  | { step: "none" };

export type BookingFacts = {
  code: string;
  status: string;
  place: string;
  slotStart: Date | null;
  reason: string | null;
  extraTries: number;
  /** Newest first. One is enough to answer with; `used` says how many there are. */
  sittings: { id: string; sections: { state: string }[] }[];
  /**
   * How many attempts have been made. Given separately because callers
   * usually fetch only the newest sitting, and "how many" decides
   * whether a try the owner gave back is still there.
   */
  used?: number;
};

export function nextStep(b: BookingFacts): NextStep {
  switch (b.status) {
    case "AWAITING_PAYMENT":
      return { step: "pay", code: b.code };
    case "CHECKING":
      return { step: "wait", code: b.code };
    case "REJECTED":
      return { step: "sendAgain", code: b.code, reason: b.reason ?? "" };
    case "EXPIRED":
    case "CANCELLED":
      return { step: "closed", code: b.code };
    case "CONFIRMED":
      break;
    default:
      return { step: "none" };
  }

  const sitting = b.sittings[0];

  // An attempt under way beats everything: the clock is running.
  if (sitting && sitting.sections.some((s) => s.state === "IN_PROGRESS")) {
    return { step: "continue" };
  }

  // A try the owner handed back is only a gift if it can be reached. The
  // centre used to treat a finished sitting as spent whatever the owner
  // had given.
  const spare = attemptsLeft(b.extraTries, b.used ?? b.sittings.length) > 0;
  if (!sitting || spare) {
    if (b.place === "CENTRE" && b.slotStart) return { step: "come", at: b.slotStart };
    return { step: "start" };
  }

  if (sitting.sections.every((s) => s.state === "DONE")) {
    return { step: "result", sittingId: sitting.id };
  }
  return { step: "marking" };
}

/** The dictionary key for the status word this step shows. */
export function statusKeyOf(step: NextStep): "awaiting" | "checking" | "rejected" | "booked" | "in_progress" | "marking" | "done" | "none" {
  switch (step.step) {
    case "pay":
      return "awaiting";
    case "wait":
      return "checking";
    case "sendAgain":
      return "rejected";
    case "start":
    case "come":
      return "booked";
    case "continue":
      return "in_progress";
    case "marking":
      return "marking";
    case "result":
      return "done";
    default:
      return "none";
  }
}
