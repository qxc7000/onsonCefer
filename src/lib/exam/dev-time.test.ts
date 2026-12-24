import { afterEach, describe, expect, it } from "vitest";
import { isScaled, scale, scaled } from "./dev-time";

/**
 * The rehearsal speed-up, and the guard that keeps it off a live site.
 *
 * The guard is the reason this file exists. A candidate getting a
 * forty-five-minute Listening in ninety seconds, because a variable was
 * left in a `.env`, is the worst bug this product could ship.
 */

const NODE_ENV = process.env.NODE_ENV;
const SCALE = process.env.DEV_TIME_SCALE;

function env(nodeEnv: string | undefined, devScale: string | undefined) {
  // process.env refuses defineProperty, and NODE_ENV is readonly in the
  // types but writable at runtime — which is exactly what a test of the
  // production guard needs.
  const e = process.env as Record<string, string | undefined>;
  if (nodeEnv === undefined) delete e.NODE_ENV;
  else e.NODE_ENV = nodeEnv;
  if (devScale === undefined) delete e.DEV_TIME_SCALE;
  else e.DEV_TIME_SCALE = devScale;
}

afterEach(() => env(NODE_ENV, SCALE));

describe("DEV_TIME_SCALE in production", () => {
  it("is ignored, however high it is set", () => {
    env("production", "30");
    expect(scale()).toBe(1);
    expect(scaled(2700)).toBe(2700);
    expect(isScaled()).toBe(false);
  });

  it("is ignored even at an absurd value", () => {
    env("production", "100000");
    expect(scaled(3600)).toBe(3600);
  });
});

describe("DEV_TIME_SCALE outside production", () => {
  it("shortens a section", () => {
    env("development", "30");
    // 45 minutes of Listening becomes 90 seconds.
    expect(scaled(2700)).toBe(90);
    expect(isScaled()).toBe(true);
  });

  it("does nothing when unset", () => {
    env("development", undefined);
    expect(scale()).toBe(1);
    expect(scaled(2700)).toBe(2700);
  });

  it("ignores nonsense rather than throwing", () => {
    for (const bad of ["", "abc", "0", "-5", "NaN"]) {
      env("development", bad);
      expect(scale()).toBe(1);
      expect(scaled(600)).toBe(600);
    }
  });

  it("never shortens a real duration to nothing", () => {
    env("development", "100000");
    // A recording of zero length would break the part, not speed it up.
    expect(scaled(45)).toBe(1);
    expect(scaled(1)).toBe(1);
  });

  it("leaves a zero duration at zero", () => {
    env("development", "30");
    // Parts with no thinking time must not gain one second of it.
    expect(scaled(0)).toBe(0);
  });

  it("applies when NODE_ENV is unset, because that is not production", () => {
    env(undefined, "30");
    expect(scale()).toBe(30);
  });
});
