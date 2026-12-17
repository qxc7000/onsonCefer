import { describe, expect, it } from "vitest";
import {
  DEFAULTS,
  SettingsInvalid,
  missingSetup,
  paymentsOpen,
  priceOf,
  validateSettings,
  type Settings,
} from "./settings-rules";

/**
 * The checks saveSettings makes, exercised through the pure parts of it.
 * The write itself needs a database; what it refuses does not.
 */

function settings(over: Partial<Settings> = {}): Settings {
  return { ...DEFAULTS, ...over };
}

describe("the seeded defaults", () => {
  it("price the tests the way the owner asked", () => {
    expect(DEFAULTS.prices).toEqual({
      full: 80_000,
      listening: 20_000,
      reading: 20_000,
      writing: 50_000,
      speaking: 50_000,
    });
  });

  it("invent no opening hours", () => {
    // A wrong price can be corrected. Invented hours put students outside
    // a locked door.
    expect(DEFAULTS.week.every((d) => d.length === 0)).toBe(true);
    expect(DEFAULTS.closed).toEqual([]);
  });

  it("leave the card empty, so nothing asks to be paid yet", () => {
    expect(DEFAULTS.card).toBe("");
    expect(paymentsOpen(DEFAULTS)).toBe(false);
  });
});

describe("whether payments are open", () => {
  it("needs sixteen digits and a name", () => {
    expect(paymentsOpen(settings({ card: "8600123412341234", cardHolder: "A B" }))).toBe(true);
    expect(paymentsOpen(settings({ card: "8600 1234 1234 1234", cardHolder: "A B" }))).toBe(true);
    expect(paymentsOpen(settings({ card: "86001234", cardHolder: "A B" }))).toBe(false);
    expect(paymentsOpen(settings({ card: "8600123412341234", cardHolder: "  " }))).toBe(false);
  });
});

describe("what the owner still has to fill in", () => {
  it("names each missing thing, and nothing once they are set", () => {
    expect(missingSetup(DEFAULTS)).toEqual(["card number", "name on the card", "centre times"]);
    const ready = settings({
      card: "8600123412341234",
      cardHolder: "CEFERMOCK",
      week: [["09:00"], [], [], [], [], [], []],
    });
    expect(missingSetup(ready)).toEqual([]);
  });
});

describe("the price of a kind", () => {
  it("reads the list rather than computing anything", () => {
    expect(priceOf(DEFAULTS, "FULL")).toBe(80_000);
    expect(priceOf(DEFAULTS, "SPEAKING")).toBe(50_000);
  });
});

describe("what a settings save refuses", () => {
  // saveSettings writes, so only its guards are exercised here — each one
  // throws before the database is touched.
  const invalid = (over: Partial<Settings>) =>
    expect(() => validateSettings(settings(over))).toThrow(SettingsInvalid);

  it("refuses a price of zero or a fraction", () => {
    invalid({ prices: { ...DEFAULTS.prices, full: 0 } });
    invalid({ prices: { ...DEFAULTS.prices, reading: 1.5 } });
    invalid({ prices: { ...DEFAULTS.prices, writing: -100 } });
  });

  it("refuses a card that is not sixteen digits", () => {
    invalid({ card: "123" });
  });

  it("refuses impossible seat counts", () => {
    invalid({ seatsPerTime: 0 });
    invalid({ seatsPerTime: 51 });
  });

  it("refuses a time that is not a time", () => {
    invalid({ week: [["9am"], [], [], [], [], [], []] });
  });

  it("refuses a closed day that is not a date", () => {
    invalid({ closed: ["25 December"] });
  });
});
