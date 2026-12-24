import { describe, expect, it } from "vitest";
import { openingClock } from "./clock";
import { limitSeconds } from "@/lib/centre/progress";
import { MULTILEVEL } from "./spec";

const listening = MULTILEVEL.sections.find((s) => s.id === "listening")!;
const TRANSFER = listening.transferSeconds;

describe("openingClock", () => {
  it("starts a fresh paper on the paper's own time", () => {
    expect(openingClock({ paperSeconds: 2100, transferWindow: TRANSFER })).toEqual({
      phase: "running",
      remaining: 2100,
    });
  });

  it("resumes inside the recordings with the transfer minutes still held back", () => {
    // 2700 of 2700 left: nothing has been spent, so the recordings have all
    // 2100 of their own, and the 600 are still to come after them.
    expect(openingClock({ secondsLeft: 2700, paperSeconds: 2100, transferWindow: TRANSFER })).toEqual({
      phase: "running",
      remaining: 2100,
    });
    expect(openingClock({ secondsLeft: 1000, paperSeconds: 2100, transferWindow: TRANSFER })).toEqual({
      phase: "running",
      remaining: 400,
    });
  });

  it("resumes into the transfer phase once the recordings are over", () => {
    expect(openingClock({ secondsLeft: 600, paperSeconds: 2100, transferWindow: TRANSFER })).toEqual({
      phase: "transfer",
      remaining: 600,
    });
    expect(openingClock({ secondsLeft: 90, paperSeconds: 2100, transferWindow: TRANSFER })).toEqual({
      phase: "transfer",
      remaining: 90,
    });
  });

  it("never hands back more than the server's budget", () => {
    // The bug this file exists for: resuming used to start at the server's
    // remaining and then add the transfer window again on top.
    const left = 1500;
    const opening = openingClock({ secondsLeft: left, paperSeconds: 2100, transferWindow: TRANSFER });
    expect(opening.remaining + TRANSFER).toBe(left);
  });

  it("gives a section with no transfer window all of its time at once", () => {
    expect(openingClock({ secondsLeft: 1200, paperSeconds: 3600, transferWindow: 0 })).toEqual({
      phase: "running",
      remaining: 1200,
    });
    expect(openingClock({ secondsLeft: 0, paperSeconds: 3600, transferWindow: 0 })).toEqual({
      phase: "running",
      remaining: 0,
    });
  });

  it("treats a section that ran out while they were away as over", () => {
    expect(openingClock({ secondsLeft: 0, paperSeconds: 2100, transferWindow: TRANSFER })).toEqual({
      phase: "transfer",
      remaining: 0,
    });
  });

  it("holds no negative clock", () => {
    expect(openingClock({ secondsLeft: -5, paperSeconds: 2100, transferWindow: TRANSFER }).remaining).toBe(0);
    expect(openingClock({ paperSeconds: -5, transferWindow: 0 }).remaining).toBe(0);
  });

  it("adds up to the server's whole-section limit", () => {
    // The two numbers the runner is given — the paper's time and the
    // section's limit — are the pair this function takes apart.
    const total = limitSeconds("listening");
    const transferWindow = total - listening.seconds;
    expect(transferWindow).toBe(TRANSFER);
    expect(openingClock({ secondsLeft: total, paperSeconds: listening.seconds, transferWindow })).toEqual({
      phase: "running",
      remaining: listening.seconds,
    });
  });
});
