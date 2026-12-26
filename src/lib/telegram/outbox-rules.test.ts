import { describe, expect, it } from "vitest";
import { BACKOFF_MINUTES, afterFailure, classify, nextTryAt } from "./outbox-rules";

/**
 * What happens to a message that did not get through.
 *
 * Every message to a student except the result used to be sent once,
 * inside a `quietly()` that logged the failure and carried on. The
 * rehearsal lost a ✅ to a few bad seconds on 26 Dec: the booking was
 * confirmed and the student never heard. Results were the exception —
 * stamped and retried — and they had the opposite bug: a student who
 * blocked the bot was retried every minute for ever.
 */

const now = new Date("2026-12-26T10:00:00.000Z");

describe("when to try again", () => {
  it("backs off: a minute, five, fifteen, an hour, six hours", () => {
    expect(BACKOFF_MINUTES).toEqual([1, 5, 15, 60, 360]);
    expect(nextTryAt(1, now)).toEqual(new Date("2026-12-26T10:01:00.000Z"));
    expect(nextTryAt(2, now)).toEqual(new Date("2026-12-26T10:05:00.000Z"));
    expect(nextTryAt(5, now)).toEqual(new Date("2026-12-26T16:00:00.000Z"));
  });

  it("gives up after the last wait", () => {
    expect(nextTryAt(6, now)).toBeNull();
    expect(nextTryAt(99, now)).toBeNull();
  });
});

describe("what a failure means", () => {
  it("treats a blocked bot as final, not as something to retry for ever", () => {
    expect(classify(new Error("Forbidden: bot was blocked by the user"))).toBe("blocked");
    expect(classify(new Error("Forbidden: user is deactivated"))).toBe("blocked");
    expect(classify(new Error("Bad Request: chat not found"))).toBe("blocked");
  });

  it("treats our own bad message as final", () => {
    expect(classify(new Error("Bad Request: can't parse entities: unexpected end tag"))).toBe("failed");
    expect(classify(new Error("Bad Request: BUTTON_URL_INVALID"))).toBe("failed");
  });

  it("treats the network as worth another go", () => {
    expect(classify(new Error("fetch failed"))).toBe("retry");
    expect(classify(new Error("This operation was aborted"))).toBe("retry");
    expect(classify(new Error("502 Bad Gateway"))).toBe("retry");
  });
});

describe("what to write after a failed attempt", () => {
  it("keeps it pending, with a wait, while there are tries left", () => {
    expect(afterFailure(1, new Error("fetch failed"), now)).toEqual({
      status: "PENDING",
      nextTryAt: new Date("2026-12-26T10:01:00.000Z"),
    });
  });

  it("stops at the end of the backoff", () => {
    expect(afterFailure(6, new Error("fetch failed"), now)).toEqual({ status: "FAILED", nextTryAt: null });
  });

  it("stops at once when the student blocked the bot", () => {
    expect(afterFailure(1, new Error("Forbidden: bot was blocked by the user"), now)).toEqual({
      status: "BLOCKED",
      nextTryAt: null,
    });
  });

  it("stops at once when the message itself is wrong", () => {
    expect(afterFailure(1, new Error("Bad Request: can't parse entities"), now)).toEqual({
      status: "FAILED",
      nextTryAt: null,
    });
  });
});
