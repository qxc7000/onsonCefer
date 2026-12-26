import { describe, expect, it } from "vitest";
import { nextStep, statusKeyOf, type BookingFacts } from "./next-step";

/**
 * One answer to "what next", for four screens that used to disagree.
 *
 * The bot's My tests never moved past "✅ Booked" — a test that had been
 * sat, marked and sent still said it. The centre's tickets treated a
 * finished sitting as spent, so an extra try the owner had given could
 * not be used there at all. The site had two more versions of the same
 * question.
 */

const base: BookingFacts = {
  code: "KCT7K2",
  status: "CONFIRMED",
  place: "ONLINE",
  slotStart: null,
  reason: null,
  extraTries: 0,
  sittings: [],
};

const done = { id: "s1", sections: [{ state: "DONE" }, { state: "DONE" }] };
const marking = { id: "s1", sections: [{ state: "DONE" }, { state: "MARKING" }] };
const running = { id: "s1", sections: [{ state: "DONE" }, { state: "IN_PROGRESS" }] };

describe("before it is paid for", () => {
  it("asks for payment", () => {
    expect(nextStep({ ...base, status: "AWAITING_PAYMENT" })).toEqual({ step: "pay", code: "KCT7K2" });
  });

  it("waits while the owner looks", () => {
    expect(nextStep({ ...base, status: "CHECKING" })).toEqual({ step: "wait", code: "KCT7K2" });
  });

  it("carries the reason when it was refused", () => {
    expect(nextStep({ ...base, status: "REJECTED", reason: "The amount doesn't match" })).toEqual({
      step: "sendAgain",
      code: "KCT7K2",
      reason: "The amount doesn't match",
    });
  });

  it("says plainly when the booking is over", () => {
    expect(nextStep({ ...base, status: "EXPIRED" })).toEqual({ step: "closed", code: "KCT7K2" });
    expect(nextStep({ ...base, status: "CANCELLED" })).toEqual({ step: "closed", code: "KCT7K2" });
  });
});

describe("once it is paid for", () => {
  it("offers Start for an online test", () => {
    expect(nextStep(base)).toEqual({ step: "start" });
  });

  it("gives a centre student a time, not a button", () => {
    const at = new Date("2026-12-28T05:00:00.000Z");
    expect(nextStep({ ...base, place: "CENTRE", slotStart: at })).toEqual({ step: "come", at });
  });

  it("says carry on while a section is open", () => {
    expect(nextStep({ ...base, sittings: [running] })).toEqual({ step: "continue" });
  });

  it("says being marked once it is handed in", () => {
    expect(nextStep({ ...base, sittings: [marking] })).toEqual({ step: "marking" });
  });

  it("points at the result when every section is marked", () => {
    expect(nextStep({ ...base, sittings: [done] })).toEqual({ step: "result", sittingId: "s1" });
  });
});

describe("a try the owner gave back", () => {
  it("turns a finished booking back into one that can be sat", () => {
    expect(nextStep({ ...base, extraTries: 1, sittings: [done] })).toEqual({ step: "start" });
  });

  it("sends a centre student back to the centre, not to the website", () => {
    const at = new Date("2026-12-28T05:00:00.000Z");
    expect(nextStep({ ...base, place: "CENTRE", slotStart: at, extraTries: 1, sittings: [done] })).toEqual({
      step: "come",
      at,
    });
  });

  it("is spent once it has been used", () => {
    expect(nextStep({ ...base, extraTries: 1, sittings: [done, done] })).toEqual({ step: "result", sittingId: "s1" });
  });

  it("never beats an attempt that is still running", () => {
    expect(nextStep({ ...base, extraTries: 1, sittings: [running] })).toEqual({ step: "continue" });
  });
});

describe("the status word each step shows", () => {
  it("has one for every step, and they are the dictionary's", () => {
    expect(statusKeyOf({ step: "pay", code: "X" })).toBe("awaiting");
    expect(statusKeyOf({ step: "wait", code: "X" })).toBe("checking");
    expect(statusKeyOf({ step: "sendAgain", code: "X", reason: "" })).toBe("rejected");
    expect(statusKeyOf({ step: "start" })).toBe("booked");
    expect(statusKeyOf({ step: "come", at: new Date() })).toBe("booked");
    expect(statusKeyOf({ step: "continue" })).toBe("in_progress");
    expect(statusKeyOf({ step: "marking" })).toBe("marking");
    expect(statusKeyOf({ step: "result", sittingId: "s1" })).toBe("done");
  });
});
