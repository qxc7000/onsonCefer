import { describe, expect, it } from "vitest";
import {
  TOKEN_LIFETIME_MS,
  canOffer,
  canRedeem,
  reportedStatus,
  safeNext,
  type StoredStatus,
  type TokenRow,
} from "./login-token";

const NOW = 1_700_000_000_000;

function row(status: StoredStatus, extra: Partial<TokenRow> = {}): TokenRow {
  return {
    status,
    expiresAt: NOW + TOKEN_LIFETIME_MS,
    studentId: status === "CONFIRMED" || status === "USED" ? "stu_1" : null,
    ...extra,
  };
}

describe("the life of a login code", () => {
  it("goes pending → seen → confirmed", () => {
    // On screen, nothing has happened yet.
    const pending = row("PENDING");
    expect(reportedStatus(pending, NOW)).toBe("pending");
    expect(canOffer(pending, NOW)).toBe(true);
    expect(canRedeem(pending, NOW)).toBe(false);

    // The bot has it and is asking the question.
    const seen = row("SEEN");
    expect(reportedStatus(seen, NOW)).toBe("seen");
    expect(canRedeem(seen, NOW)).toBe(false);

    // They tapped Yes.
    const confirmed = row("CONFIRMED");
    expect(reportedStatus(confirmed, NOW)).toBe("confirmed");
    expect(canRedeem(confirmed, NOW)).toBe(true);
  });

  it("asks again when a code the bot already has is scanned a second time", () => {
    // They closed the chat without answering. Refusing here would leave
    // them with a code that looks fine and can never work.
    expect(canOffer(row("SEEN"), NOW)).toBe(true);
  });

  it("confirms nobody without a student on the code", () => {
    expect(canRedeem(row("CONFIRMED", { studentId: null }), NOW)).toBe(false);
  });
});

describe("a code that was refused", () => {
  it("tells the screen it was declined, and cannot be used", () => {
    const declined = row("DECLINED");
    expect(reportedStatus(declined, NOW)).toBe("declined");
    expect(canRedeem(declined, NOW)).toBe(false);
    // Burnt: pressing Yes afterwards must not revive it.
    expect(canOffer(declined, NOW)).toBe(false);
  });
});

describe("a code that ran out of time", () => {
  it("is expired whatever it was doing", () => {
    const gone = { expiresAt: NOW - 1 };
    for (const status of ["PENDING", "SEEN", "CONFIRMED", "DECLINED"] as const) {
      expect(reportedStatus(row(status, gone), NOW)).toBe("expired");
      expect(canOffer(row(status, gone), NOW)).toBe(false);
      expect(canRedeem(row(status, gone), NOW)).toBe(false);
    }
  });

  it("is still good on its last millisecond", () => {
    expect(reportedStatus(row("PENDING", { expiresAt: NOW + 1 }), NOW)).toBe("pending");
    expect(reportedStatus(row("PENDING", { expiresAt: NOW }), NOW)).toBe("expired");
  });
});

describe("a code used twice", () => {
  it("works once and then looks exactly like one that never existed", () => {
    const confirmed = row("CONFIRMED");
    expect(canRedeem(confirmed, NOW)).toBe(true);

    // The poll that claimed it marks it USED in the same write.
    const spent = row("USED");
    expect(canRedeem(spent, NOW)).toBe(false);
    expect(reportedStatus(spent, NOW)).toBe("expired");

    // An unknown code answers the same way, so a code photographed off
    // someone's screen reveals nothing about whether it was ever real.
    expect(reportedStatus(null, NOW)).toBe("expired");
  });
});

describe("where ?next= may send somebody", () => {
  it("keeps a plain path on this site", () => {
    expect(safeNext("/profile")).toBe("/profile");
    expect(safeNext("/tests/my?page=2")).toBe("/tests/my?page=2");
  });

  it("refuses anything that leaves the site", () => {
    expect(safeNext("//evil.com")).toBe("/profile");
    expect(safeNext("https://evil.com")).toBe("/profile");
    expect(safeNext("http://evil.com")).toBe("/profile");
    // Some browsers read a backslash as a slash while parsing an authority.
    expect(safeNext("/\\evil.com")).toBe("/profile");
    expect(safeNext("javascript:alert(1)")).toBe("/profile");
  });

  it("falls back when there is nothing to go back to", () => {
    expect(safeNext(null)).toBe("/profile");
    expect(safeNext(undefined)).toBe("/profile");
    expect(safeNext("")).toBe("/profile");
  });
});
