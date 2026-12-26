import { describe, expect, it } from "vitest";
import { grid, markupFor, type Button, type Buttons, type Menu } from "./api";

/**
 * One keyboard per message, and what shape it is in.
 *
 * Telegram allows exactly one `reply_markup`, and the bot's booking flow
 * asks for two at once: the step's inline buttons, and the standing menu
 * under the message box. The menu used to win, which dropped the buttons
 * — so the booking summary arrived with nothing to press and nobody could
 * finish a booking in the bot at all.
 *
 * And every keyboard used to go out as a single row. Telegram gives each
 * button in a row an equal slice of the width, so fourteen days arrived
 * as fourteen slivers of "…". That is the "times cut in half" the owner
 * saw. Rows are chosen per step now, and the shape is checked here.
 */

const BUTTONS: Buttons = [
  [{ text: "✅ Correct, go to payment", data: "b:confirm" }],
  [
    { text: "✏️ Change", data: "b:back:place" },
    { text: "✖️ Cancel", data: "b:cancel" },
  ],
];
const MENU: Menu = [["📝 Book a test", "📋 My tests"], ["🌐 Website"]];

type Inline = { inline_keyboard: { text: string; callback_data?: string; url?: string }[][] };

describe("markupFor", () => {
  it("keeps the step's buttons when a menu is asked for too", () => {
    const markup = markupFor({ buttons: BUTTONS, menu: MENU });
    expect(markup).toHaveProperty("inline_keyboard");
    expect(markup).not.toHaveProperty("keyboard");
    const inline = (markup as Inline).inline_keyboard;
    expect(inline.map((row) => row.length)).toEqual([1, 2]);
    expect(inline[0][0].callback_data).toBe("b:confirm");
  });

  it("sends the menu when the message has no buttons of its own", () => {
    const markup = markupFor({ menu: MENU });
    expect(markup).toHaveProperty("keyboard");
    expect(markup).toMatchObject({ is_persistent: true, resize_keyboard: true });
  });

  it("lets a contact request beat everything: it is the whole step", () => {
    const markup = markupFor({ buttons: BUTTONS, menu: MENU, requestContact: "📱 Share phone" });
    expect(markup).toMatchObject({
      keyboard: [[{ text: "📱 Share phone", request_contact: true }]],
      one_time_keyboard: true,
    });
  });

  it("carries nothing when nothing was asked for", () => {
    expect(markupFor({})).toBeUndefined();
    expect(markupFor({ buttons: [] })).toBeUndefined();
    expect(markupFor({ buttons: [[]] })).toBeUndefined();
    expect(markupFor({ buttons: [[]], menu: MENU })).toHaveProperty("keyboard");
  });

  it("passes a url button through as a url, not a callback", () => {
    const markup = markupFor({ buttons: [[{ text: "Open the test", url: "https://example.test/t" }]] });
    expect((markup as Inline).inline_keyboard[0][0]).toEqual({
      text: "Open the test",
      url: "https://example.test/t",
    });
  });
});

describe("grid", () => {
  const five: Button[] = Array.from({ length: 5 }, (_, i) => ({ text: `b${i}`, data: `d${i}` }));

  it("lays a flat list out a row at a time, last row short", () => {
    expect(grid(five, 3).map((r) => r.length)).toEqual([3, 2]);
    expect(grid(five, 2).map((r) => r.length)).toEqual([2, 2, 1]);
    expect(grid(five, 1).map((r) => r.length)).toEqual([1, 1, 1, 1, 1]);
  });

  it("keeps the order the student reads in", () => {
    expect(grid(five, 2)[0].map((b) => b.text)).toEqual(["b0", "b1"]);
    expect(grid(five, 2)[2].map((b) => b.text)).toEqual(["b4"]);
  });

  it("has nothing to lay out when there is nothing", () => {
    expect(grid([], 3)).toEqual([]);
  });
});

describe("what a row may hold", () => {
  /** The rule from the blueprint: nothing wider than the phone can draw. */
  const fits = (rows: Buttons) =>
    rows.every((row) => {
      if (row.length > 3) return false;
      const limit = row.length === 1 ? 64 : row.length === 2 ? 24 : 12;
      return row.every((b) => b.text.length <= limit);
    });

  it("accepts the shapes the steps use", () => {
    expect(fits(BUTTONS)).toBe(true);
    // Days, three per row, short labels.
    expect(fits(grid(["Se 29 dek", "Ch 30 dek", "Sh 2 yan", "Se 5 yan"].map((t) => ({ text: t, data: t })), 3))).toBe(true);
    // Times, two per row, with the end time and the seats left.
    expect(fits(grid(["10:00–13:00 · 3 ta joy", "14:00–17:00 · joy yoʻq"].map((t) => ({ text: t, data: t })), 2))).toBe(true);
  });

  it("refuses what the bot used to send: everything in one row", () => {
    const fourteenDays = grid(Array.from({ length: 14 }, (_, i) => ({ text: `Se ${i} dek`, data: `d${i}` })), 14);
    expect(fits(fourteenDays)).toBe(false);
  });

  it("refuses a long label squeezed in beside another", () => {
    expect(fits([[{ text: "🧩 Toʻliq mock · 80 000 soʻm", data: "a" }, { text: "🎧 Listening · 20 000 soʻm", data: "b" }]])).toBe(false);
  });
});
